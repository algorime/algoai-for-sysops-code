package expo.modules.t3nativecontrols

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.system.Os
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.TimeZone

private const val STORE = "algoai-time-zone"
private const val ZONE = "zone"

private fun isKnown(zone: String) = TimeZone.getAvailableIDs().contains(zone)

/** AlgoAI for SysOps: keeps the server's time zone for the next start (ALGOAI.md, change 17). */
class AlgoaiTimeZoneModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AlgoaiTimeZone")

    Function("save") { zone: String ->
      val context = appContext.reactContext ?: error("The app is not active.")
      if (isKnown(zone)) {
        context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putString(ZONE, zone)
          .apply()
      }
    }
  }
}

/**
 * Gives the app's process the saved zone before anything reads one: Java's default is what Intl and
 * the native date pickers use, TZ is what Hermes' Date uses. Without a saved zone the phone's stays.
 */
class AlgoaiTimeZoneProvider : ContentProvider() {
  override fun onCreate(): Boolean {
    val zone = context?.getSharedPreferences(STORE, Context.MODE_PRIVATE)?.getString(ZONE, null)
    if (zone != null && isKnown(zone)) {
      Os.setenv("TZ", zone, true)
      TimeZone.setDefault(TimeZone.getTimeZone(zone))
    }
    return true
  }

  override fun query(
    uri: Uri,
    projection: Array<out String>?,
    selection: String?,
    selectionArgs: Array<out String>?,
    sortOrder: String?
  ): Cursor? = null

  override fun getType(uri: Uri): String? = null

  override fun insert(uri: Uri, values: ContentValues?): Uri? = null

  override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?) = 0

  override fun update(
    uri: Uri,
    values: ContentValues?,
    selection: String?,
    selectionArgs: Array<out String>?
  ) = 0
}
