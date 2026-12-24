package com.miedower.app

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.miedower.app.ui.screens.HomeScreen
import com.miedower.app.ui.screens.OrderWebViewScreen
import com.miedower.app.ui.screens.QrScannerScreen
import com.miedower.app.ui.theme.MieDowerTheme
import com.miedower.app.util.NetworkMonitor
import com.miedower.app.util.QrUrlValidator
import com.miedower.app.util.QrValidationResult
import com.miedower.app.util.ValidatedOrderTarget
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private sealed class AppRoute {
    data object Home : AppRoute()
    data object Scanner : AppRoute()
    data class Order(val target: ValidatedOrderTarget) : AppRoute()
}

class MainActivity : ComponentActivity() {

    private var deepLinkUrl by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
        )

        deepLinkUrl = extractDeepLinkUrl(intent)

        setContent {
            MieDowerTheme {
                val scope = rememberCoroutineScope()
                val isOnline by NetworkMonitor.observeConnectivity(this)
                    .collectAsState(initial = NetworkMonitor.isOnline(this))

                var currentRoute by remember { mutableStateOf<AppRoute>(AppRoute.Home) }
                var lastValidTarget by remember { mutableStateOf<ValidatedOrderTarget?>(null) }
                var isProcessingQr by remember { mutableStateOf(false) }

                // Handle incoming deep link (https://miedower.vercel.app/order?outlet=...&table=...&token=...)
                LaunchedEffect(deepLinkUrl) {
                    val incoming = deepLinkUrl ?: return@LaunchedEffect
                    deepLinkUrl = null
                    when (val validated = QrUrlValidator.validate(incoming)) {
                        is QrValidationResult.Valid -> {
                            lastValidTarget = validated.target
                            currentRoute = AppRoute.Order(validated.target)
                        }
                        is QrValidationResult.Invalid -> {
                            currentRoute = AppRoute.Home
                        }
                    }
                }

                AnimatedContent(
                    targetState = currentRoute,
                    transitionSpec = { fadeIn() togetherWith fadeOut() },
                    label = "routeTransition"
                ) { route ->
                    when (route) {
                        is AppRoute.Home -> HomeScreen(
                            isOnline = isOnline,
                            isProcessingQr = isProcessingQr,
                            lastTarget = lastValidTarget,
                            onScanClick = { currentRoute = AppRoute.Scanner },
                            onContinueLastOrder = {
                                lastValidTarget?.let { target ->
                                    currentRoute = AppRoute.Order(target)
                                }
                            }
                        )

                        is AppRoute.Scanner -> QrScannerScreen(
                            onBack = { currentRoute = AppRoute.Home },
                            onQrValid = { target ->
                                lastValidTarget = target
                                isProcessingQr = true
                                currentRoute = AppRoute.Home
                                scope.launch {
                                    delay(350L)
                                    isProcessingQr = false
                                    currentRoute = AppRoute.Order(target)
                                }
                            }
                        )

                        is AppRoute.Order -> OrderWebViewScreen(
                            target = route.target,
                            isOnline = isOnline,
                            onBackToHome = { currentRoute = AppRoute.Home },
                            onRescanQr = { currentRoute = AppRoute.Scanner }
                        )
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        deepLinkUrl = extractDeepLinkUrl(intent)
    }

    private fun extractDeepLinkUrl(intent: Intent?): String? {
        if (intent?.action != Intent.ACTION_VIEW) return null
        return intent.dataString
    }
}
