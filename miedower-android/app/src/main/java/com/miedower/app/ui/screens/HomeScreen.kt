package com.miedower.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.automirrored.rounded.HelpOutline
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.miedower.app.ui.theme.BrandAmberBg
import com.miedower.app.ui.theme.BrandAmberBorder
import com.miedower.app.ui.theme.BrandAmberText
import com.miedower.app.ui.theme.BrandBorder
import com.miedower.app.ui.theme.BrandCream
import com.miedower.app.ui.theme.BrandDark
import com.miedower.app.ui.theme.BrandEmerald
import com.miedower.app.ui.theme.BrandEmeraldBg
import com.miedower.app.ui.theme.BrandOrange
import com.miedower.app.ui.theme.BrandRed
import com.miedower.app.ui.theme.BrandRedBorder
import com.miedower.app.ui.theme.BrandRedSoft
import com.miedower.app.ui.theme.BrandSurface
import com.miedower.app.ui.theme.BrandTextMuted
import com.miedower.app.ui.theme.BrandTextSubtle
import com.miedower.app.util.ValidatedOrderTarget

@Composable
fun HomeScreen(
    isOnline: Boolean,
    isProcessingQr: Boolean,
    lastTarget: ValidatedOrderTarget?,
    onScanClick: () -> Unit,
    onContinueLastOrder: () -> Unit
) {
    var showHelpDialog by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BrandCream)
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(modifier = Modifier.height(10.dp))

            // Brand Logo Header
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(
                            Brush.linearGradient(listOf(BrandRed, BrandOrange))
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.LocalFireDepartment,
                        contentDescription = "Logo Mie Dower",
                        tint = Color.White,
                        modifier = Modifier.size(28.dp)
                    )
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(
                        text = buildAnnotatedString {
                            withStyle(SpanStyle(color = BrandDark, fontWeight = FontWeight.ExtraBold)) {
                                append("Mie ")
                            }
                            withStyle(SpanStyle(color = BrandRed, fontWeight = FontWeight.ExtraBold)) {
                                append("Dower")
                            }
                        },
                        fontSize = 24.sp,
                        letterSpacing = (-0.5).sp
                    )
                    Text(
                        text = "QR Table Self-Ordering App",
                        style = MaterialTheme.typography.bodySmall,
                        color = BrandTextSubtle,
                        fontWeight = FontWeight.Medium
                    )
                }
            }

            Spacer(modifier = Modifier.height(20.dp))

            // Offline Banner
            if (!isOnline) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = BrandAmberBg,
                    border = BorderStroke(1.dp, BrandAmberBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.WifiOff,
                            contentDescription = null,
                            tint = BrandAmberText,
                            modifier = Modifier.size(20.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "Koneksi internet sedang terputus. Aktifkan data seluler atau Wi-Fi untuk memesan.",
                            style = MaterialTheme.typography.bodySmall,
                            color = BrandAmberText,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
                Spacer(modifier = Modifier.height(14.dp))
            }

            // Main Hero Card
            Surface(
                shape = RoundedCornerShape(28.dp),
                color = BrandSurface,
                border = BorderStroke(1.dp, BrandBorder),
                shadowElevation = 2.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Box(
                        modifier = Modifier.size(86.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .size(78.dp)
                                .clip(RoundedCornerShape(24.dp))
                                .background(BrandRedSoft),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.QrCodeScanner,
                                contentDescription = null,
                                tint = BrandRed,
                                modifier = Modifier.size(40.dp)
                            )
                        }
                        Box(
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(BrandOrange),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Restaurant,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(18.dp))

                    Text(
                        text = "Pesan Langsung dari Meja",
                        style = MaterialTheme.typography.titleLarge,
                        color = BrandDark,
                        textAlign = TextAlign.Center
                    )

                    Spacer(modifier = Modifier.height(8.dp))

                    Text(
                        text = "Arahkan kamera ke stiker QR Code di meja Anda untuk membuka menu sesuai outlet dan nomor meja secara otomatis.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = BrandTextMuted,
                        textAlign = TextAlign.Center
                    )

                    Spacer(modifier = Modifier.height(22.dp))

                    // Primary CTA: SCAN QR MEJA
                    Button(
                        onClick = onScanClick,
                        shape = RoundedCornerShape(16.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = BrandRed,
                            contentColor = Color.White
                        ),
                        contentPadding = PaddingValues(vertical = 16.dp, horizontal = 20.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.QrCodeScanner,
                            contentDescription = null,
                            modifier = Modifier.size(22.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "SCAN QR MEJA",
                            style = MaterialTheme.typography.labelLarge
                        )
                    }

                    // Resume Last Session Button if available
                    if (lastTarget != null) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Surface(
                            onClick = onContinueLastOrder,
                            shape = RoundedCornerShape(14.dp),
                            color = BrandEmeraldBg,
                            border = BorderStroke(1.dp, BrandEmerald.copy(alpha = 0.35f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Rounded.CheckCircle,
                                        contentDescription = null,
                                        tint = BrandEmerald,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = "Lanjutkan ${lastTarget.outlet.replaceFirstChar { it.uppercase() }} • Meja ${lastTarget.tableNumber.toString().padStart(2, '0')}",
                                        style = MaterialTheme.typography.titleSmall,
                                        color = BrandEmerald
                                    )
                                }
                                Icon(
                                    imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                                    contentDescription = null,
                                    tint = BrandEmerald,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(20.dp))
                    HorizontalDivider(color = BrandBorder.copy(alpha = 0.7f))
                    Spacer(modifier = Modifier.height(16.dp))

                    // How to Order
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "CARA MEMESAN",
                            style = MaterialTheme.typography.labelSmall,
                            color = BrandTextSubtle
                        )
                        OrderStepRow(
                            number = "1",
                            text = "Tekan tombol SCAN QR MEJA di atas dan izinkan akses kamera."
                        )
                        OrderStepRow(
                            number = "2",
                            text = "Pindai QR Code pada meja Anda (Meja 1, Meja 2, dst.)."
                        )
                        OrderStepRow(
                            number = "3",
                            text = "Pilih menu favorit, tentukan level pedas, lalu bayar via QRIS atau Kasir."
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Outlet Info Card
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = BrandSurface,
                border = BorderStroke(1.dp, BrandBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(BrandRedSoft),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.LocationOn,
                            contentDescription = null,
                            tint = BrandOrange,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Outlet Tersedia",
                            style = MaterialTheme.typography.labelSmall,
                            color = BrandTextSubtle
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = if (lastTarget != null) {
                                "Mie Dower - ${lastTarget.outlet.replaceFirstChar { it.uppercase() }}"
                            } else {
                                "Mie Dower - Janti & Cabang Resmi"
                            },
                            style = MaterialTheme.typography.titleSmall,
                            color = BrandDark
                        )
                        Text(
                            text = "Identitas outlet & nomor meja terdeteksi otomatis dari QR.",
                            style = MaterialTheme.typography.bodySmall,
                            color = BrandTextSubtle
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Customer Help Button
            OutlinedButton(
                onClick = { showHelpDialog = true },
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, BrandRedBorder),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = BrandSurface,
                    contentColor = BrandRed
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.HelpOutline,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "Bantuan Pelanggan",
                    style = MaterialTheme.typography.titleSmall
                )
            }

            Spacer(modifier = Modifier.height(20.dp))

            Text(
                text = "miedower.vercel.app • Pemesanan Aman & Resmi",
                style = MaterialTheme.typography.bodySmall,
                color = BrandTextSubtle,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(8.dp))
        }

        // Loading Overlay when processing QR Code
        if (isProcessingQr) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.45f)),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = BrandSurface
                ) {
                    Column(
                        modifier = Modifier.padding(horizontal = 32.dp, vertical = 24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        CircularProgressIndicator(color = BrandRed)
                        Spacer(modifier = Modifier.height(14.dp))
                        Text(
                            text = "Memproses QR Meja...",
                            style = MaterialTheme.typography.titleSmall,
                            color = BrandDark
                        )
                    }
                }
            }
        }
    }

    if (showHelpDialog) {
        AlertDialog(
            onDismissRequest = { showHelpDialog = false },
            containerColor = BrandSurface,
            title = {
                Text(
                    text = "Bantuan Pelanggan",
                    style = MaterialTheme.typography.titleMedium,
                    color = BrandDark
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "• Pastikan stiker QR Code meja tidak terlipat, kotor, atau terlalu gelap. Gunakan tombol senter (flash) pada scanner bila diperlukan.",
                        style = MaterialTheme.typography.bodySmall,
                        color = BrandTextMuted
                    )
                    Text(
                        text = "• Aplikasi hanya memproses QR Code resmi dari domain miedower.vercel.app.",
                        style = MaterialTheme.typography.bodySmall,
                        color = BrandTextMuted
                    )
                    Text(
                        text = "• Jika QR meja tidak terbaca atau ingin mengganti meja, silakan hubungi kasir atau kru Mie Dower terdekat.",
                        style = MaterialTheme.typography.bodySmall,
                        color = BrandTextMuted
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = { showHelpDialog = false }) {
                    Text("Mengerti", color = BrandRed, fontWeight = FontWeight.Bold)
                }
            }
        )
    }
}

@Composable
private fun OrderStepRow(number: String, text: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Top
    ) {
        Box(
            modifier = Modifier
                .size(22.dp)
                .clip(CircleShape)
                .background(BrandRedSoft),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = number,
                fontSize = 11.sp,
                fontWeight = FontWeight.ExtraBold,
                color = BrandRed
            )
        }
        Spacer(modifier = Modifier.width(10.dp))
        Text(
            text = text,
            style = MaterialTheme.typography.bodySmall,
            color = BrandTextMuted,
            modifier = Modifier.weight(1f)
        )
    }
}
