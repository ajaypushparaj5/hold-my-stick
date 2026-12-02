package org.holdmystick.pcm

import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.concurrent.thread

class PcmModule : Module() {
    @Volatile private var recorder: AudioRecord? = null
    private var worker: Thread? = null

    @Synchronized private fun stopCapture() {
        val active = recorder ?: return
        recorder = null
        try { active.stop() } finally {
            worker?.join()
            active.release()
            worker = null
        }
    }

    override fun definition() = ModuleDefinition {
        Name("HoldPcm")
        Events("frame", "failure")
        AsyncFunction("start") { frameMs: Int ->
            stopCapture()
            val rate = 16000
            val frame = ByteArray(rate * frameMs.coerceIn(20, 200) / 1000 * 2)
            val channel = AudioFormat.CHANNEL_IN_MONO
            val format = AudioFormat.ENCODING_PCM_16BIT
            val min = AudioRecord.getMinBufferSize(rate, channel, format)
            val active = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, rate, channel,
                format, maxOf(min, frame.size * 4))
            try { active.startRecording() } catch (e: Exception) { active.release(); throw e }
            recorder = active
            worker = thread(name = "hold-pcm") {
                while (recorder === active) {
                    val count = active.read(frame, 0, frame.size)
                    if (count <= 0) {
                        if (recorder === active) sendEvent("failure", emptyMap<String, Any>())
                        break
                    }
                    if (recorder === active) sendEvent("frame", mapOf("pcm" to
                        Base64.encodeToString(frame, 0, count, Base64.NO_WRAP)))
                }
            }
        }
        AsyncFunction("stop") { stopCapture() }
        OnDestroy { stopCapture() }
    }
}
