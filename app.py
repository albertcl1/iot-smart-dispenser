from flask import Flask, jsonify, request, render_template, redirect, session
import paho.mqtt.client as mqtt
import ssl, json, threading, time
from database import init_db, get_conn
from dotenv import load_dotenv
import os


# ======================
# KONFIGURASI MQTT
# ======================
load_dotenv() 
MQTT_HOST = os.getenv("HOST")
MQTT_PORT = int(os.getenv("PORT"))
MQTT_USERNAME = os.getenv("USERNAME_S")
MQTT_PASSWORD = os.getenv("PASSWORD")
INTERVAL = int(os.getenv("INTERVAL"))
MQTT_TOPIC = "dispenser/+/+/+/berat"
                    # /gedung/lantai/nomorDispenser

# ======================
# DATA CACHE TERAKHIR
# ======================
last_data = {}

# ======================
# SETUP MQTT
# ======================
def on_connect(client, userdata, flags, rc, properties=None):
    print("[MQTT] Connected:", rc)
    client.subscribe(MQTT_TOPIC)
    print("[MQTT] Subscribed:", MQTT_TOPIC)

def on_message(client, userdata, msg):
    try:
        parts = msg.topic.split("/")
        _, gedung, lantai, node, event = parts

        payload = json.loads(msg.payload.decode())
        weight = payload.get("weight")
        ts = payload.get("ts", time.time())

        last_data[node] = {
            "gedung": gedung,
            "lantai": lantai,
            "weight": weight,
            "timestamp": ts
        }

        print(f"[DATA] {node}: {weight} kg @ {gedung}-{lantai}")

    except Exception as e:
        print("[ERROR]", e)

def mqtt_thread():
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.username_pw_set(MQTT_USERNAME, MQTT_PASSWORD)
    client.tls_set(tls_version=ssl.PROTOCOL_TLSv1_2)
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(MQTT_HOST, MQTT_PORT)
    client.loop_forever()

# ======================
# SETUP FLASK
# ======================
app = Flask(__name__)

# Routing buat render index html
@app.route("/")
def index():
    return render_template("index.html")

# Merge data dari broker hiveMQ ke database lokal
@app.route("/api/merged_data")
def merged_data():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM dispenser").fetchall()
    conn.close()

    result = []
    current_time = time.time()
    OFFLINE_THRESHOLD = 60

    for row in rows:
        node_id = row["id"]
        meta = {
            "id": node_id,
            "gedung": row["gedung"],
            "lantai": row["lantai"],
            "lokasi": row["lokasi"],
            "aktif": row["aktif"]
        }

        # Cek apakah ada data di cache memori (last_data)
        if node_id in last_data:
            tele = last_data[node_id]
            last_ts = tele.get("timestamp", 0)
            
            # Hitung selisih waktu
            time_diff = current_time - last_ts

            meta["weight"] = tele["weight"]
            meta["timestamp"] = last_ts
            
            # LOGIKA UTAMA: Cek Status Offline vs Online
            if time_diff > OFFLINE_THRESHOLD:
                meta["status"] = "offline" # Data basi/lama
            else:
                # Jika Online, baru cek berat air
                w = tele["weight"]
                if w is None:
                    meta["status"] = "offline"
                elif w <= 1:
                    meta["status"] = "empty"
                elif w <= 3:
                    meta["status"] = "low"
                else:
                    meta["status"] = "ok"
        else:
            # Tidak pernah kirim data sejak server nyala
            meta["weight"] = None
            meta["timestamp"] = None
            meta["status"] = "offline"

        result.append(meta)

    return jsonify(result)

# Route untuk menambah dispenser
@app.route("/api/add_dispenser", methods=["POST"])
def api_add_dispenser():
    data = request.json
    
    # Ambil semua data dari request
    id_disp = data.get("id")
    gedung = data.get("gedung")
    lantai = data.get("lantai")
    lokasi = data.get("lokasi")
    aktif = int(data.get("aktif", 1)) # Default 1 jika tidak ada
    
    conn = get_conn()
    try:
        # Query Insert lengkap
        conn.execute("""
            INSERT INTO dispenser (id, gedung, lantai, lokasi, aktif) 
            VALUES (?, ?, ?, ?, ?)
        """, (id_disp, gedung, lantai, lokasi, aktif))
        conn.commit()
        msg = "Berhasil menambahkan dispenser"
        status = 200
    except Exception as e:
        msg = f"Gagal: {str(e)}"
        status = 500
    finally:
        conn.close()
        
    return jsonify({"message": msg}), status

# Routing untuk api edit dispenser
@app.route("/api/edit_dispenser", methods=["POST"])
def api_edit_dispenser():
    data = request.json
    
    # Ambil data dari JSON
    id_disp = data.get("id")
    gedung = data.get("gedung")
    lantai = data.get("lantai")
    lokasi = data.get("lokasi")
    # Pastikan status dikonversi ke integer (0 atau 1)
    aktif = int(data.get("aktif")) 
    
    conn = get_conn()
    try:
        # Query Update
        conn.execute("""
            UPDATE dispenser 
            SET gedung=?, lantai=?, lokasi=?, aktif=?
            WHERE id=?
        """, (gedung, lantai, lokasi, aktif, id_disp))
        
        conn.commit()
        msg = "Data berhasil diperbarui!"
        status = 200
    except Exception as e:
        msg = f"Gagal update: {str(e)}"
        status = 500
    finally:
        conn.close()
        
    return jsonify({"message": msg}), status

@app.route("/api/delete_dispenser", methods=["POST"])
def api_delete_dispenser():
    data = request.json
    id_disp = data.get("id")
    
    conn = get_conn()
    try:
        # Jalankan Query Delete
        conn.execute("DELETE FROM dispenser WHERE id = ?", (id_disp,))
        conn.commit()
        msg = f"Dispenser {id_disp} berhasil dihapus."
        status = 200
    except Exception as e:
        msg = f"Gagal menghapus: {str(e)}"
        status = 500
    finally:
        conn.close()
        
    return jsonify({"message": msg}), status

# ======================
# MAIN RUNTIME
# ======================
if __name__ == "__main__":
    init_db()
    threading.Thread(target=mqtt_thread, daemon=True).start()
    print("[SYSTEM] MQTT Thread started...")

    # mulai flask di main thread
    print("[SYSTEM] Flask running at http://127.0.0.1:5000/")
    app.run(host="0.0.0.0", port=5000)