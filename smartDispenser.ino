#include <ESP8266WiFi.h>
#include <PubSubClient.h>
#include <time.h> 
#include "HX711.h" 

// Konfigurasi wifi
const char* ssid = "Albert";        
const char* password = "12345678"; 

// Konfigurasi broker mqtt
const char* mqtt_server = "b44ce224da25456ba2e9740a6dae8491.s1.eu.hivemq.cloud";
const int mqtt_port = 8883;
const char* mqtt_user = "Publisher"; 
const char* mqtt_pass = "Admin123";

// Konfigurasi identitas (lokasi dan ID) untuk menjadi topik dari mqtt
const char* node_id = "DISP00";
const char* gedung  = "gedung9";
const char* lantai  = "SB";

// Konfigurasi untuk pin pada esp
#define DOUT  D2
#define CLK   D1

HX711 scale;
float calibration_factor = 22646; 
WiFiClientSecure espClient;
PubSubClient client(espClient);

unsigned long lastMsg = 0;
#define MSG_INTERVAL 5000 // Baca & Kirim setiap 5 detik

// Setup zona waktu untuk timestamp
#define MY_NTP_SERVER "pool.ntp.org"

void setup() {
  Serial.begin(115200);
  delay(100);
  Serial.println("\n\n=== STARTING SYSTEM ===");

  setup_wifi();

  configTime(7 * 3600, 0, MY_NTP_SERVER);
  Serial.print("Sinkronisasi Waktu");
  while (time(nullptr) < 100000) {
    Serial.print(".");
    delay(500);
  }
  Serial.println("\n[TIME] Waktu tersinkronisasi!");

  espClient.setInsecure(); 
  client.setServer(mqtt_server, mqtt_port);

  Serial.println("[SENSOR] Menyiapkan Load Cell...");
  scale.begin(DOUT, CLK);
  scale.set_scale(calibration_factor);

  scale.tare(); 
  
  Serial.println("[SENSOR] Load Cell Siap!");
}

void loop() {
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  unsigned long now = millis();
  if (now - lastMsg > MSG_INTERVAL) {
    lastMsg = now;

    float currentWeight = scale.get_units(5); 

    if (currentWeight < 0) {
      currentWeight = 0.00;
    }

    Serial.print("[SENSOR] Berat Terbaca: ");
    Serial.print(currentWeight);
    Serial.println(" kg");
    sendToBroker(currentWeight);
  }
}
// Fungsi setup wifi
void setup_wifi() {
  delay(10);
  Serial.print("[WIFI] Connecting to ");
  Serial.println(ssid);

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n[WIFI] Connected IP: ");
  Serial.println(WiFi.localIP());
}
// Fungsi untukmasalah reconnecting ke broker
void reconnect() {
  while (!client.connected()) {
    Serial.print("[MQTT] Connecting... ");
    // Client ID Random agar tidak konflik
    String clientId = "ESP8266-";
    clientId += String(random(0xffff), HEX);

    if (client.connect(clientId.c_str(), mqtt_user, mqtt_pass)) {
      Serial.println("Success!");
    } else {
      Serial.print("Failed, rc=");
      Serial.print(client.state());
      Serial.println(" try again in 5s");
      delay(5000);
    }
  }
}
// Fungsi untuk kirim data ke broker
void sendToBroker(float weight) {
  // Ambil Timestamp Saat Ini (Real-time)
  time_t now = time(nullptr);
  
  // Buat Payload JSON
  char payload[128];
  snprintf(payload, sizeof(payload), 
           "{\"node\": \"%s\", \"weight\": %.2f, \"ts\": %ld}", 
           node_id, weight, (long)now);

  // Buat topik sesuai identitas dari esp
  char topic[100];
  snprintf(topic, sizeof(topic), "dispenser/%s/%s/%s/berat", gedung, lantai, node_id);

  // Publish ke HiveMQ
  Serial.print("[PUB] ");
  Serial.print(topic);
  Serial.print(" -> ");
  Serial.println(payload);

  if (!client.publish(topic, payload)) {
    Serial.println("[PUB] Gagal mengirim!");
  }
}