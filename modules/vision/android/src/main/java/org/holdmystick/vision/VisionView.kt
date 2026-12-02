package org.holdmystick.vision

import android.content.Context
import androidx.camera.view.PreviewView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

class VisionView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
    init { latest = this }
    val preview: PreviewView = PreviewView(context).also {
        it.layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
        it.scaleType = PreviewView.ScaleType.FILL_CENTER
        addView(it)
    }

    override fun onDetachedFromWindow() {
        if (latest === this) latest = null
        super.onDetachedFromWindow()
    }

    companion object { var latest: VisionView? = null }
}
