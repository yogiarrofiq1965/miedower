package com.miedower.app.util

import android.net.Uri

/**
 * Validated MieDower table order URL payload.
 * Notice: `originalUrl` preserves every query parameter untouched (including `token`).
 */
data class ValidatedOrderTarget(
    val originalUrl: String,
    val outlet: String,
    val tableNumber: Int,
    val hasToken: Boolean
)

sealed class QrValidationResult {
    data class Valid(val target: ValidatedOrderTarget) : QrValidationResult()
    data class Invalid(val message: String) : QrValidationResult()
}

object QrUrlValidator {
    const val BASE_URL = "https://miedower.vercel.app"
    const val ALLOWED_HOST = "miedower.vercel.app"
    private const val ORDER_PATH = "/order"

    private const val INVALID_MSG =
        "QR Code tidak valid. Pastikan Anda memindai QR Code resmi di meja Mie Dower."
    private const val WRONG_DOMAIN_MSG =
        "QR Code berasal dari luar domain resmi Mie Dower (miedower.vercel.app)."
    private const val MISSING_PARAM_MSG =
        "Informasi meja atau token pada QR Code tidak lengkap. Silakan scan ulang QR resmi di meja Anda."

    /**
     * Strictly validates a scanned QR string or deep link URL.
     * - Scheme must be https
     * - Host must match `miedower.vercel.app` (case-insensitive)
     * - Path must be `/order`
     * - Must contain non-empty `outlet`, positive integer `table`, and non-empty `token`
     * - Original URL query string is preserved verbatim without stripping/modifying token.
     */
    fun validate(rawInput: String?): QrValidationResult {
        val raw = rawInput?.trim().orEmpty()
        if (raw.isEmpty()) return QrValidationResult.Invalid(INVALID_MSG)

        val uri = try {
            Uri.parse(raw)
        } catch (_: Exception) {
            return QrValidationResult.Invalid(INVALID_MSG)
        }

        val scheme = uri.scheme?.lowercase()
        val host = uri.host?.lowercase()
        val path = uri.path?.trimEnd('/')

        if (scheme != "https" || host.isNullOrEmpty()) {
            return QrValidationResult.Invalid(INVALID_MSG)
        }

        if (host != ALLOWED_HOST) {
            return QrValidationResult.Invalid(WRONG_DOMAIN_MSG)
        }

        if (path != ORDER_PATH) {
            return QrValidationResult.Invalid(INVALID_MSG)
        }

        val outlet = uri.getQueryParameter("outlet")?.trim().orEmpty()
        val tableRaw = uri.getQueryParameter("table")?.trim().orEmpty()
        val token = uri.getQueryParameter("token")?.trim().orEmpty()

        val tableNumber = tableRaw.toIntOrNull()
        if (outlet.isEmpty() || token.isEmpty() || tableNumber == null || tableNumber <= 0) {
            return QrValidationResult.Invalid(MISSING_PARAM_MSG)
        }

        return QrValidationResult.Valid(
            ValidatedOrderTarget(
                originalUrl = raw,
                outlet = outlet,
                tableNumber = tableNumber,
                hasToken = true
            )
        )
    }

    /**
     * Checks whether a navigation URL inside WebView belongs to the official Mie Dower domain.
     */
    fun isAllowedInternalUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        return try {
            val uri = Uri.parse(url)
            uri.scheme?.lowercase() == "https" &&
                uri.host?.lowercase() == ALLOWED_HOST
        } catch (_: Exception) {
            false
        }
    }
}
