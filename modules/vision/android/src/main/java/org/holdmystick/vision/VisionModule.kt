package org.holdmystick.vision

import android.Manifest
import android.content.pm.PackageManager
import android.os.SystemClock
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.google.mediapipe.framework.image.MediaImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.PoseLandmarker
import com.google.mediapipe.tasks.vision.core.RunningMode
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import kotlin.math.acos
import kotlin.math.max
import kotlin.math.min

private data class Prescription(
    val catalogue: String,
    val reps: Int,
    val maxRange: Float?,
)

class VisionModule : Module() {
    private var cameraProvider: ProcessCameraProvider? = null
    private var landmarker: PoseLandmarker? = null
    private var executor: ExecutorService? = null
    private var running = false
    private var prescription: Prescription? = null
    private var repCount = 0
    private var bestAngle = 0f
    private var trackingLosses = 0
    private var state = "down"
    private var startedAt = 0L

    override fun definition() = ModuleDefinition {
        Name("HoldVision")
        Events("session")
        View(VisionView::class) { }

        Function("supports") { value: Map<String, Any?> ->
            val catalogue = value["catalogue"] as? String ?: return@Function false
            catalogue in setOf("knee-extension", "arm-raise", "sit-to-stand")
        }

        AsyncFunction("start") { value: Map<String, Any?> ->
            start(value)
        }
        AsyncFunction("stop") { stop() }
        OnDestroy { stop() }
    }

    private fun start(value: Map<String, Any?>) {
        val context = appContext.reactContext ?: error("React context unavailable")
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(appContext.currentActivity ?: error("Activity unavailable"), arrayOf(Manifest.permission.CAMERA), 7123)
            error("Camera permission requested. Start again after allowing camera access.")
        }
        stop()
        val catalogue = value["catalogue"] as? String ?: error("Exercise catalogue is required")
        prescription = Prescription(catalogue, (value["reps"] as? Number)?.toInt() ?: 10,
            (value["maxRangeDegrees"] as? Number)?.toFloat())
        val options = PoseLandmarker.PoseLandmarkerOptions.builder()
            .setBaseOptions(BaseOptions.builder().setModelAssetPath("pose_landmarker_lite.task").build())
            .setRunningMode(RunningMode.LIVE_STREAM)
            .setMinPoseDetectionConfidence(0.55f)
            .setMinPosePresenceConfidence(0.55f)
            .setMinTrackingConfidence(0.55f)
            .setResultListener { result, _ -> onResult(result) }
            .setErrorListener { sendEvent("session", mapOf("kind" to "tracking", "available" to false)) }
            .build()
        landmarker = PoseLandmarker.createFromOptions(context, options)
        executor = Executors.newSingleThreadExecutor()
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            cameraProvider = future.get()
            val analysis = ImageAnalysis.Builder()
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .build()
            analysis.setAnalyzer(executor!!) { image ->
                val media = image.image
                if (media == null || !running) { image.close(); return@setAnalyzer }
                val mpImage = MediaImageBuilder(media).build()
                landmarker?.detectAsync(mpImage, SystemClock.uptimeMillis())
                image.close()
            }
            val preview = Preview.Builder().build()
            val view = VisionView.latest?.preview
            if (view != null) preview.setSurfaceProvider(view.surfaceProvider)
            cameraProvider?.unbindAll()
            cameraProvider?.bindToLifecycle(appContext.currentActivity!!, CameraSelector.DEFAULT_FRONT_CAMERA, preview, analysis)
            running = true
            startedAt = SystemClock.elapsedRealtime()
            sendEvent("session", mapOf("kind" to "tracking", "available" to false))
        }, ContextCompat.getMainExecutor(context))
    }

    private fun onResult(result: PoseLandmarkerResult) {
        val landmarks = result.landmarks().firstOrNull()
        val p = prescription ?: return
        if (landmarks == null) {
            trackingLosses++
            sendEvent("session", mapOf("kind" to "tracking", "available" to false))
            return
        }
        val angle = exerciseAngle(p.catalogue, landmarks)
        if (angle == null) {
            sendEvent("session", mapOf("kind" to "tracking", "available" to false))
            return
        }
        sendEvent("session", mapOf("kind" to "tracking", "available" to true))
        bestAngle = max(bestAngle, angle)
        val threshold = max(18f, (p.maxRange ?: 45f) * .55f)
        if (state == "down" && angle >= threshold) {
            state = "up"
            repCount++
            sendEvent("session", mapOf("kind" to "rep", "count" to repCount, "angle" to angle, "bestAngle" to bestAngle))
            if (repCount >= p.reps) finish()
        } else if (state == "up" && angle < threshold * .72f) state = "down"
        sendEvent("session", mapOf("kind" to "metrics", "angle" to angle, "bestAngle" to bestAngle,
            "formStatus" to if (angle >= threshold) "good" else "try to straighten more"))
    }

    private fun exerciseAngle(catalogue: String, l: List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark>): Float? {
        val triple = when (catalogue) {
            "knee-extension" -> intArrayOf(23, 25, 27)
            "arm-raise" -> intArrayOf(23, 11, 15)
            "sit-to-stand" -> intArrayOf(11, 23, 25)
            else -> return null
        }
        val a = l[triple[0]]; val b = l[triple[1]]; val c = l[triple[2]]
        val abx = a.x() - b.x(); val aby = a.y() - b.y(); val abz = a.z() - b.z()
        val cbx = c.x() - b.x(); val cby = c.y() - b.y(); val cbz = c.z() - b.z()
        val denom = max(0.0001, Math.sqrt((abx*abx + aby*aby + abz*abz).toDouble() * (cbx*cbx + cby*cby + cbz*cbz).toDouble()))
        return Math.toDegrees(acos(((abx*cbx + aby*cby + abz*cbz) / denom).coerceIn(-1.0, 1.0))).toFloat()
    }

    private fun finish() {
        sendEvent("session", mapOf("kind" to "complete", "reps" to repCount,
            "formScore" to min(1f, bestAngle / 90f), "bestAngle" to bestAngle,
            "durationSeconds" to ((SystemClock.elapsedRealtime() - startedAt) / 1000),
            "trackingLosses" to trackingLosses))
        stop()
    }

    private fun stop() {
        running = false
        cameraProvider?.unbindAll()
        cameraProvider = null
        landmarker?.close()
        landmarker = null
        executor?.shutdownNow()
        executor = null
        prescription = null
        repCount = 0
        bestAngle = 0f
        trackingLosses = 0
        state = "down"
    }
}
