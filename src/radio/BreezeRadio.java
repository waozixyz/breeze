package xyz.waozi.inbe;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import java.io.IOException;

/** One player for the Breeze host, shared across navigation between pages. */
public final class BreezeRadio {
    private static final String[] streams = {"https://radio.stereoscenic.com/asp-s",
        "https://radio.stereoscenic.com/ama-s", "https://radio.stereoscenic.com/mod-s"};
    private final Handler main = new Handler(Looper.getMainLooper());
    private final AudioManager audio;
    private MediaPlayer player;
    private volatile String status = "stopped";
    private volatile boolean closed;
    private int volume = 50;
    private final AudioManager.OnAudioFocusChangeListener focus = change -> {
        if (change < 0) {
            main.post(() -> release("stopped"));
        }
    };

    public BreezeRadio(Context context) {
        audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
    }

    private void release(String state) {
        if (player != null) {
            MediaPlayer old = player;
            player = null;
            old.release();
            audio.abandonAudioFocus(focus);
        }
        status = state;
    }

    private void setVolume(int percent) {
        volume = percent;
        if (player != null) {
            float level = volume / 100.0f;
            player.setVolume(level, level);
        }
    }

    private void tune(int station) {
        if (closed) {
            return;
        }
        release("connecting");
        if (audio == null
            || audio.requestAudioFocus(
                   focus, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
                != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            status = "error";
            return;
        }
        try {
            MediaPlayer next = new MediaPlayer();
            player = next;
            next.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build());
            next.setOnPreparedListener(ready -> {
                if (ready != player || closed) {
                    return;
                }
                try {
                    setVolume(volume);
                    ready.start();
                    status = "playing";
                } catch (IllegalStateException failure) {
                    release("error");
                }
            });
            next.setOnErrorListener((failed, what, extra) -> {
                if (failed == player) {
                    release("error");
                }
                return true;
            });
            next.setOnCompletionListener(ended -> {
                if (ended == player) {
                    release("stopped");
                }
            });
            next.setDataSource(streams[station]);
            next.prepareAsync();
            main.postDelayed(() -> {
                if (next == player && status.equals("connecting")) {
                    release("error");
                }
            }, 20000);
        } catch (IOException | RuntimeException failure) {
            release("error");
        }
    }

    public String call(String action) {
        if (closed) {
            return null;
        }
        if (action.equals("status")) {
            return status;
        }
        if (action.equals("stop")) {
            main.post(() -> release("stopped"));
            return "stopped";
        }
        try {
            if (action.startsWith("tune:")) {
                int station = Integer.parseInt(action.substring(5));
                if (station >= 0 && station < streams.length) {
                    main.post(() -> tune(station));
                    return "connecting";
                }
            } else if (action.startsWith("volume:")) {
                int value = Integer.parseInt(action.substring(7));
                if (value >= 0 && value <= 100) {
                    main.post(() -> setVolume(value));
                    return status;
                }
            }
        } catch (NumberFormatException invalid) {
            return null;
        }
        return null;
    }

    public void close() {
        closed = true;
        main.post(() -> release("stopped"));
    }
}
