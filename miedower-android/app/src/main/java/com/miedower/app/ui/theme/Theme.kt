package com.miedower.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val MieDowerLightColors = lightColorScheme(
    primary = BrandRed,
    onPrimary = Color.White,
    primaryContainer = BrandRedSoft,
    onPrimaryContainer = BrandRedDark,
    secondary = BrandOrange,
    onSecondary = Color.White,
    background = BrandCream,
    onBackground = BrandDark,
    surface = BrandSurface,
    onSurface = BrandDark,
    surfaceVariant = Color(0xFFF4F4F5),
    onSurfaceVariant = BrandTextMuted,
    outline = BrandBorder,
    error = BrandRed,
    onError = Color.White
)

@Composable
fun MieDowerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = MieDowerLightColors,
        typography = MieDowerTypography,
        content = content
    )
}
