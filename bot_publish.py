import paho.mqtt.client as mqtt
import ssl
import json
import time
import random
from datetime import datetime
from dotenv import load_dotenv
import os

# ====== KONFIGURASI MQTT ======
load_dotenv()
MQTT_HOST = os.getenv("HOST")
MQTT_PORT = int(os.getenv("PORT"))
MQTT_USERNAME = os.getenv("USERNAME_P")
MQTT_PASSWORD = os.getenv("PASSWORD")
INTERVAL = int(os.getenv("INTERVAL"))

# ====== DEFINISI RENTANG BERAT MRG ======
ranges = {
    "DISP05": (10, 19),
    "DISP02": (13, 19),
    "DISP03": (1, 3),
    "DISP04": (3,5),
}

# ====== DEFINISI NODE DUMMY DENGAN RENTANG BENAR ======
nodes = {
    "DISP05": {"gedung": "gedung9", "lantai": "SB", "berat": random.uniform(*ranges["DISP05"])},
    "DISP02": {"gedung": "gedung10", "lantai": "1", "berat": random.uniform(*ranges["DISP02"])},
    "DISP03": {"gedung": "gedung9", "lantai": "1", "berat": random.uniform(*ranges["DISP03"])},
    "DISP04": {"gedung": "gedung9", "lantai": "3", "berat": random.uniform(*ranges["DISP04"])},
}

# ====== SETUP MQTT CLIENT ======
client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
client.username_pw_set(MQTT_USERNAME, MQTT_PASSWORD)
client.tls_set(tls_version=ssl.PROTOCOL_TLSv1_2)
client.connect(MQTT_HOST, MQTT_PORT)
client.loop_start()

print("Dummy publisher dimulai...\n")

while True:
    for node_id, info in nodes.items():
        # Penurunan realistis 50-200 gram per interval
        info["berat"] -= random.uniform(0.05, 0.2)

        # Reset sesuai rentang masing-masing bila berat <=0
        if info["berat"] <= 0:
            low, high = ranges[node_id]
            info["berat"] = random.uniform(low, high)

        payload = {
            "node": node_id,
            "weight": round(info["berat"], 2),
            "ts": int(time.time())
        }

        topic = f"dispenser/{info['gedung']}/{info['lantai']}/{node_id}/berat"
        client.publish(topic, json.dumps(payload))

        print(f"[{datetime.now().strftime('%H:%M:%S')}] {node_id} → {round(info['berat'],2)} kg")

    time.sleep(INTERVAL)
