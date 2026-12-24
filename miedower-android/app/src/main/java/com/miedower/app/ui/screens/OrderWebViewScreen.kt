package com.miedower.app.ui.screens

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.util.Log
import android.view.View
import android.webkit.ConsoleMessage
import android.webkit.CookieManager
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.miedower.app.BuildConfig
import com.miedower.app.ui.theme.BrandBorder
import com.miedower.app.ui.theme.BrandCream
import com.miedower.app.ui.theme.BrandDark
import com.miedower.app.ui.theme.BrandRed
import com.miedower.app.ui.theme.BrandRedSoft
import com.miedower.app.ui.theme.BrandSurface
import com.miedower.app.ui.theme.BrandTextMuted
import com.miedower.app.util.QrUrlValidator
import com.miedower.app.util.ValidatedOrderTarget

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun OrderWebViewScreen(
    target: ValidatedOrderTarget,
    isOnline: Boolean,
    onBackToHome: () -> Unit,
    onRescanQr: () -> Unit
) {
    val context = LocalContext.current
    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var progress by remember { mutableIntStateOf(0) }
    var isLoading by remember { mutableStateOf(true) }
    var pageError by remember { mutableStateOf<String?>(null) }

    // Android physical/gesture Back button navigation
    BackHandler {
        val wv = webViewRef
        if (wv != null && wv.canGoBack()) {
            wv.goBack()
        } else {
            onBackToHome()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BrandSurface)
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        // Compact In-App Navigation Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(BrandSurface)
                .padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBackToHome) {
                    Icon(
                        imageVector = Icons.Rounded.Home,
                        contentDescription = "Beranda",
                        tint = BrandDark
                    )
                }
                Column {
                    Text(
                        text = "Mie Dower • ${target.outlet.replaceFirstChar { it.uppercase() }}",
                        style = MaterialTheme.typography.titleSmall,
                        color = BrandDark
                    )
                    Text(
                        text = "Meja ${target.tableNumber.toString().padStart(2, '0')}",
                        style = MaterialTheme.typography.labelSmall,
                        color = BrandRed
                    )
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(
                    onClick = {
                        pageError = null
                        webViewRef?.reload()
                    }
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = "Muat ulang",
                        tint = BrandTextMuted
                    )
                }
                Surface(
                    onClick = onRescanQr,
                    shape = RoundedCornerShape(10.dp),
                    color = BrandRedSoft
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.QrCodeScanner,
                            contentDescription = "Ganti Meja",
                            tint = BrandRed,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Scan",
                            style = MaterialTheme.typography.labelSmall,
                            color = BrandRed
                        )
                    }
                }
            }
        }

        if (isLoading && progress in 1..99) {
            LinearProgressIndicator(
                progress = { progress / 100f },
                color = BrandRed,
                trackColor = BrandRedSoft,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp)
            )
        } else {
            HorizontalDivider(color = BrandBorder)
        }

        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            AndroidView(
                factory = { ctx ->
                    WebView(ctx).apply {
                        if (BuildConfig.DEBUG) {
                            WebView.setWebContentsDebuggingEnabled(true)
                        }
                        setLayerType(View.LAYER_TYPE_HARDWARE, null)
                        CookieManager.getInstance().setAcceptCookie(true)
                        CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)

                        settings.apply {
                            // JavaScript & DOM Storage are required for Next.js App Router, cart sessionStorage & Supabase Realtime
                            javaScriptEnabled = true
                            domStorageEnabled = true
                            loadsImagesAutomatically = true
                            useWideViewPort = true
                            loadWithOverviewMode = true
                            setSupportZoom(false)
                            textZoom = 100
                            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                            allowFileAccess = false
                            allowContentAccess = false
                            cacheMode = WebSettings.LOAD_DEFAULT
                            userAgentString = "$userAgentString MieDowerAndroid/1.0"
                        }

                        setDownloadListener { url, _, _, _, _ ->
                            if (!url.isNullOrBlank()) {
                                try {
                                    ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                                } catch (_: Exception) {
                                    // ignore if no handler available
                                }
                            }
                        }

                        webChromeClient = object : WebChromeClient() {
                            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                                progress = newProgress
                                if (newProgress >= 100) {
                                    isLoading = false
                                }
                            }

                            override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                                if (BuildConfig.DEBUG && consoleMessage != null) {
                                    Log.d(
                                        "MieDowerWebView",
                                        "[${consoleMessage.messageLevel()}] ${consoleMessage.message()} (${consoleMessage.sourceId()}:${consoleMessage.lineNumber()})"
                                    )
                                }
                                return super.onConsoleMessage(consoleMessage)
                            }
                        }

                        webViewClient = object : WebViewClient() {
                            override fun onPageStarted(
                                view: WebView?,
                                url: String?,
                                favicon: Bitmap?
                            ) {
                                isLoading = true
                                pageError = null
                            }

                            override fun onPageFinished(view: WebView?, url: String?) {
                                isLoading = false
                                // Compatibility fix for Android WebView backdrop-filter + transform compositing bugs
                                // Keeps modal detail panel above the scrim, properly sized to viewport, and scrollable.
                                view?.evaluateJavascript(
                                    """
                                    (function() {
                                      if (!document.getElementById('miedower-webview-modal-fix')) {
                                        var style = document.createElement('style');
                                        style.id = 'miedower-webview-modal-fix';
                                        style.textContent = [
                                          '[class*="backdrop-blur"] { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
                                          '.fixed.inset-0.z-50 { z-index: 9995 !important; display: flex !important; align-items: flex-end !important; justify-content: center !important; }',
                                          '.fixed.inset-0.z-50 > .fixed.inset-0 { background-color: rgba(0,0,0,0.58) !important; z-index: 9990 !important; opacity: 1 !important; }',
                                          '.fixed.inset-0.z-50 > div.relative.z-10 { position: fixed !important; left: 0 !important; right: 0 !important; bottom: 0 !important; margin: 0 auto !important; width: 100% !important; max-width: 28rem !important; max-height: 88vh !important; max-height: 88dvh !important; z-index: 9999 !important; transform: none !important; opacity: 1 !important; visibility: visible !important; display: flex !important; flex-direction: column !important; background-color: #ffffff !important; border-top-left-radius: 1.5rem !important; border-top-right-radius: 1.5rem !important; overflow: hidden !important; }',
                                          '.fixed.inset-0.z-50 > div.relative.z-10 .overflow-y-auto, .miedower-sheet-panel .overflow-y-auto { min-height: 0 !important; -webkit-overflow-scrolling: touch !important; }'
                                        ].join('\n');
                                        document.head.appendChild(style);
                                      }
                                    })();
                                    """.trimIndent(),
                                    null
                                )
                            }

                            override fun shouldOverrideUrlLoading(
                                view: WebView?,
                                request: WebResourceRequest?
                            ): Boolean {
                                val reqUrl = request?.url ?: return true
                                val scheme = reqUrl.scheme?.lowercase()

                                // Allow official Mie Dower HTTPS URLs inside WebView
                                if (QrUrlValidator.isAllowedInternalUrl(reqUrl.toString())) {
                                    return false
                                }

                                // Allow safe external schemes (WhatsApp, phone, mail) via OS chooser
                                if (scheme == "tel" || scheme == "mailto" || scheme == "whatsapp") {
                                    return try {
                                        ctx.startActivity(Intent(Intent.ACTION_VIEW, reqUrl))
                                        true
                                    } catch (_: Exception) {
                                        true
                                    }
                                }

                                // Block arbitrary external URLs inside WebView
                                return true
                            }

                            override fun onReceivedSslError(
                                view: WebView?,
                                handler: SslErrorHandler?,
                                error: SslError?
                            ) {
                                // Never bypass SSL validation errors
                                handler?.cancel()
                                pageError =
                                    "Koneksi aman (SSL) gagal diverifikasi. Pastikan jaringan Anda aman dan coba lagi."
                            }

                            override fun onReceivedError(
                                view: WebView?,
                                request: WebResourceRequest?,
                                error: WebResourceError?
                            ) {
                                if (request?.isForMainFrame == true) {
                                    isLoading = false
                                    pageError =
                                        "Tidak dapat memuat halaman pemesanan Mie Dower. Periksa koneksi internet Anda lalu coba lagi."
                                }
                            }
                        }

                        // Load exact original QR URL with all query parameters & token preserved
                        loadUrl(target.originalUrl)
                        webViewRef = this
                    }
                },
                update = { view ->
                    if (view.url == null && pageError == null) {
                        view.loadUrl(target.originalUrl)
                    }
                },
                modifier = Modifier.fillMaxSize()
            )

            // Offline or Load Error Overlay
            if (!isOnline || pageError != null) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(BrandCream)
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Surface(
                        shape = RoundedCornerShape(24.dp),
                        color = BrandSurface,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.WifiOff,
                                contentDescription = null,
                                tint = BrandRed,
                                modifier = Modifier.size(48.dp)
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                            Text(
                                text = if (!isOnline) "Tidak Ada Koneksi Internet" else "Gagal Memuat Halaman",
                                style = MaterialTheme.typography.titleMedium,
                                color = BrandDark,
                                textAlign = TextAlign.Center
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = pageError
                                    ?: "Periksa koneksi Wi-Fi atau data seluler Anda, lalu muat ulang halaman.",
                                style = MaterialTheme.typography.bodySmall,
                                color = BrandTextMuted,
                                textAlign = TextAlign.Center
                            )
                            Spacer(modifier = Modifier.height(18.dp))
                            Button(
                                onClick = {
                                    pageError = null
                                    webViewRef?.loadUrl(target.originalUrl)
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = BrandRed),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Refresh,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Muat Ulang", fontWeight = FontWeight.Bold)
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            OutlinedButton(
                                onClick = onBackToHome,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Kembali ke Beranda", color = BrandDark)
                            }
                        }
                    }
                }
            }
        }
    }
}
