import math
import os
import shutil
import struct
import urllib.request
import wave
from PIL import Image


def generate_fallback_wav(wav_path: str):
    sr = 22050
    dur = 3.0
    notes = [(523.25, 0.0, 1.0), (659.25, 0.8, 1.8), (783.99, 1.6, 3.0)]
    frames = bytearray()
    for i in range(int(sr * dur)):
        t = i / sr
        val = 0.0
        for freq, t0, t1 in notes:
            if t0 <= t <= t1:
                env = math.exp(-3.0 * (t - t0))
                val += 0.35 * env * math.sin(2 * math.pi * freq * t)
        sample = max(-32767, min(32767, int(val * 32767)))
        frames += struct.pack("<h", sample)
    with wave.open(wav_path, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(frames)


def bundle_adhan_audio(res_dir: str):
    raw_dir = os.path.join(res_dir, "raw")
    os.makedirs(raw_dir, exist_ok=True)
    mp3_path = os.path.join(raw_dir, "adhan.mp3")
    url = "https://www.islamcan.com/audio/adhan/azan1.mp3"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = resp.read()
        if len(data) > 5000:
            with open(mp3_path, "wb") as f:
                f.write(data)
            print(f"Downloaded authentic Adhan MP3 ({len(data):,} bytes)")
            return
    except Exception as e:
        print(f"Adhan download failed ({e}); generating fallback audio...")

    wav_path = "fallback_adhan.wav"
    generate_fallback_wav(wav_path)
    ret = os.system(f'ffmpeg -y -i "{wav_path}" -b:a 96k "{mp3_path}"')
    if ret != 0 or not os.path.exists(mp3_path):
        shutil.copy(wav_path, os.path.join(raw_dir, "adhan.wav"))
        print("Saved fallback adhan.wav")
    else:
        print("Converted fallback adhan.mp3 successfully")
    if os.path.exists(wav_path):
        os.remove(wav_path)


def apply_custom_icons(res_dir: str):
    v26 = os.path.join(res_dir, "mipmap-anydpi-v26")
    if os.path.exists(v26):
        shutil.rmtree(v26)

    sizes = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    src = Image.open("www/icon.png").convert("RGBA")
    for folder, px in sizes.items():
        out_dir = os.path.join(res_dir, folder)
        os.makedirs(out_dir, exist_ok=True)
        resized = src.resize((px, px), Image.LANCZOS)
        resized.save(os.path.join(out_dir, "ic_launcher.png"))
        resized.save(os.path.join(out_dir, "ic_launcher_round.png"))
    print("Applied custom Manarah launcher icons.")


def patch_android_manifest(manifest_path: str):
    with open(manifest_path, "r", encoding="utf-8") as f:
        xml = f.read()

    perms = [
        "android.permission.RECORD_AUDIO",
        "android.permission.ACCESS_COARSE_LOCATION",
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.SCHEDULE_EXACT_ALARM",
        "android.permission.RECEIVE_BOOT_COMPLETED",
        "android.permission.WAKE_LOCK",
        "android.permission.VIBRATE",
    ]
    inject = ""
    for p in perms:
        if p not in xml:
            inject += f'    <uses-permission android:name="{p}" />\n'
    if inject:
        xml = xml.replace("</manifest>", inject + "</manifest>")

    if "android.speech.RecognitionService" not in xml:
        queries_xml = '''    <queries>
        <intent>
            <action android:name="android.speech.RecognitionService" />
        </intent>
    </queries>
'''
        xml = xml.replace("</manifest>", queries_xml + "</manifest>")

    if "usesCleartextTraffic" not in xml:
        xml = xml.replace("<application", '<application android:usesCleartextTraffic="true"', 1)

    with open(manifest_path, "w", encoding="utf-8") as f:
        f.write(xml)
    print("Patched AndroidManifest.xml with notifications, exact alarm, audio & location permissions.")


if __name__ == "__main__":
    res_dir = "android/app/src/main/res"
    manifest_path = "android/app/src/main/AndroidManifest.xml"
    bundle_adhan_audio(res_dir)
    apply_custom_icons(res_dir)
    patch_android_manifest(manifest_path)
    print("Android setup complete!")
