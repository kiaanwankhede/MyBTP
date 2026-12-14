"""streamlit-mic-recorder 0.0.8 (MyBTP practice build). MyBTP has no microphone access: the recorder shows its buttons,
and Record lets you pick an audio file that is returned as if it had been recorded."""


def mic_recorder(start_prompt="Start recording", stop_prompt="Stop recording", just_once=False, use_container_width=False,
                 format="webm", callback=None, args=(), kwargs={}, key=None):
    import streamlit as _st
    import base64
    k = _st._key("mic_recorder", start_prompt, key)
    _st._stack[-1].append({"t": "mic", "k": k, "label": str(start_prompt), "stop": str(stop_prompt)})
    ev = _st._R.event
    if ev.get("type") == "mic" and ev.get("key") == k and ev.get("b64"):
        out = {"bytes": base64.b64decode(ev["b64"]), "sample_rate": 16000, "sample_width": 2, "format": format, "id": 1}
        if callback:
            callback(*args, **kwargs)
        return out
    return None
