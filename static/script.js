document.addEventListener("DOMContentLoaded", () => {

    // === 1. KONFIGURASI ===
    const API_URL = "/api/merged_data"; 
    const API_ADD = "/api/add_dispenser"; 
    const API_EDIT = "/api/edit_dispenser";
    const API_DELETE = "/api/delete_dispenser";

    let globalData = [];
    let currentUser = {}; 

    // === 2. SELEKTOR DOM ===
    const appContainer = document.getElementById("app-container");
    const loginPage = document.getElementById("page-login");
    const loginForm = document.getElementById("login-form");
    const userDisplay = document.getElementById("user-display");
    const logoutButton = document.getElementById("logout-button");
    
    // Dashboard Elements
    const cardContainer = document.getElementById("card-container");
    const notifikasiContainer = document.getElementById("notifikasi-container");
    const searchBar = document.getElementById("search-bar");
    const filterStatus = document.getElementById("filter-status");
    
    // Admin Elements
    const nodesTableBody = document.getElementById("nodes-table-body");
    const btnTambahDispenser = document.getElementById("btn-tambah-dispenser");
    
    // Modal & Form Elements
    const modalForm = document.getElementById("modal-form-dispenser");
    const btnCloseModal = document.querySelector(".close-modal");
    const formDispenser = document.getElementById("form-dispenser");
    const modalTitle = document.getElementById("modal-title");
    
    // Form Inputs
    const inputId = document.getElementById("input-id");
    const inputGedung = document.getElementById("input-gedung");
    const inputLantai = document.getElementById("input-lantai");
    const inputLokasi = document.getElementById("input-lokasi");
    const inputStatus = document.getElementById("input-status");
    const formMode = document.getElementById("form-mode"); // Hidden input

    const navLinks = document.querySelectorAll(".nav-link");

    // === 3. FUNGSI FETCH DATA ===
    async function fetchData() {
        try {
            const response = await fetch(API_URL);
            const data = await response.json();
            globalData = data;
            
            renderDashboard();
            if (currentUser.role === 'admin') {
                renderNodesTable();
            }
        } catch (error) {
            console.error("Gagal mengambil data:", error);
        }
    }

    // Auto refresh 5 detik
    setInterval(fetchData, 5000);

    // === 4. RENDER DASHBOARD (CARD) ===
    function renderDashboard() {
        if(!cardContainer) return;
        
        const keyword = searchBar ? searchBar.value.toLowerCase() : "";
        const statusFilter = filterStatus ? filterStatus.value : "all";

        cardContainer.innerHTML = "";
        notifikasiContainer.innerHTML = '<h2><i class="fas fa-bell"></i> Notifikasi Real-Time</h2>'; 
        let notifikasiAda = false;

        globalData.forEach(dispenser => {
            // Hanya tampilkan yang statusnya AKTIF (1) di dashboard utama? 
            // Atau tampilkan semua tapi kasih tanda maintenance? 
            // Asumsi: Tampilkan semua dulu.
            
            const weight = dispenser.weight !== null ? dispenser.weight : 0; 
            
            // Format Lokasi Lengkap untuk Card
            // Cth: Gedung 9 - Lt. 1 (Depan Lift)
            const locationTitle = `${dispenser.gedung} - Lt. ${dispenser.lantai}`;
            const locationDetail = dispenser.lokasi;

            // Logic Status Warna
            // Logic Status Warna & Icon
            let statusClass, statusText, statusIcon, badgeColor;
            
            // Format tampilan berat (Jika offline, tampilkan strip "-")
            let displayWeight = weight.toFixed(2);

            if (dispenser.aktif === 0) {
                return; // Skip ke iterasi berikutnya
            }
            // CEK STATUS OFFLINE DARI BACKEND
            else if (dispenser.status === 'offline') {
                statusClass = "status-offline";
                statusText = "OFFLINE";
                statusIcon = "fa-wifi"; // Atau fa-plug-circle-xmark
                badgeColor = "abu";
                displayWeight = "-"; // Jangan tampilkan angka lama agar tidak menipu
            } 
            else if (weight <= 1) {
                statusClass = "status-habis";
                statusText = "HABIS";
                statusIcon = "fa-battery-empty";
                badgeColor = "merah";
            } else if (weight <= 3) {
                statusClass = "status-hampir-habis";
                statusText = "HAMPIR HABIS";
                statusIcon = "fa-battery-quarter";
                badgeColor = "kuning";
            } else {
                statusClass = "status-penuh";
                statusText = "AMAN";
                statusIcon = "fa-battery-full";
                badgeColor = "hijau";
            }

            // Filter
            if (statusFilter !== "all") {
                 if (statusFilter === 'habis' && statusText !== 'HABIS') return;
                 if (statusFilter === 'hampir-habis' && statusText !== 'HAMPIR HABIS') return;
                 if (statusFilter === 'aman' && statusText !== 'AMAN') return;
            }

            // Search (Cari berdasarkan ID, Gedung, Lantai, atau Lokasi)
            const textData = `${dispenser.id} ${locationTitle} ${locationDetail}`.toLowerCase();
            if (!textData.includes(keyword)) return;

            // HTML Card
            const cardHTML = `
                <div class="dispenser-card ${statusClass}" data-id="${dispenser.id}">
                    <div class="card-header">
                        <div style="display:flex; flex-direction:column;">
                            <h3 style="margin-bottom:5px;">${locationTitle}</h3>
                            <small style="color:#2c3e50; font-weight: 600;">${locationDetail}</small>
                        </div>
                        <span class="status-badge ${badgeColor}">
                            ${statusText}
                        </span>
                    </div>
                    <div class="card-body">
                        <div style="position: relative;">
                            <i class="fas ${statusIcon} icon-status"></i>
                            ${statusText === 'OFFLINE' ? '<i class="fas fa-slash" style="position:absolute; font-size:1rem; color:#e74c3c; left:0; top:0;"></i>' : ''}
                        </div>
                        
                        <div style="text-align: right;">
                            <p class="percentage" style="font-size: 2.5rem; margin-bottom:0;">
                                ${displayWeight} <span style="font-size: 1rem; color:#777;">${statusText === 'OFFLINE' ? '' : 'L'}</span>
                            </p>
                            <small style="color: #aaa;">ID: ${dispenser.id}</small>
                        </div>
                    </div>
                </div>
            `;

            cardContainer.innerHTML += cardHTML;

            // Notifikasi (Hanya jika aktif)
            if (dispenser.aktif === 1 && (statusText === 'HABIS' || statusText === 'HAMPIR HABIS')) {
                notifikasiAda = true;
                const notifHTML = `
                    <div class="notifikasi-item ${statusText === 'HABIS' ? 'prioritas-tinggi' : 'prioritas-sedang'}">
                        <div>
                            <strong>${statusText}:</strong> ${locationTitle} (${locationDetail})<br>
                            <small>Sisa air: ${weight.toFixed(2)} kg</small>
                        </div>
                    </div>
                `;
                notifikasiContainer.innerHTML += notifHTML;
            }
        });

        if (!notifikasiAda) {
            notifikasiContainer.innerHTML += "<p style='color:#666; font-style:italic;'>Aman terkendali.</p>";
        }
    }

    // === 5. RENDER ADMIN TABLE ===
    function renderNodesTable() {
        if(!nodesTableBody) return;
        nodesTableBody.innerHTML = "";
        
        globalData.forEach(node => {
            const isActive = parseInt(node.aktif) === 1;
            
            // Kita gabungkan info lokasi agar rapi
            const lokasiFull = `<strong>${node.gedung} - Lt.${node.lantai}</strong><br><small class="text-muted">${node.lokasi}</small>`;
            
            const rowHTML = `
                <tr>
                    <td>${node.id}</td>
                    <td>${lokasiFull}</td>
                    <td>${node.weight !== null ? parseFloat(node.weight).toFixed(2) + ' L' : '-'}</td>
                    <td>
                        <span class="status-badge ${isActive ? 'hijau' : 'merah'}">
                            ${isActive ? 'Aktif' : 'Non-Aktif/Maintenance'}
                        </span>
                    </td>
                    <td>
                        <div style="display: flex; gap: 5px;">
                            <button class="btn btn-warning btn-edit" data-id="${node.id}" title="Edit Data">
                                <i class="fas fa-pencil-alt"></i>
                            </button>
                            <button class="btn btn-danger btn-delete" data-id="${node.id}" title="Hapus Permanen">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
            nodesTableBody.innerHTML += rowHTML;
        });
    }

    // === EVENT LISTENER: EDIT & DELETE (DELEGATION) ===
    if (nodesTableBody) {
        nodesTableBody.addEventListener('click', async (e) => {
            // A. LOGIC EDIT
            const btnEdit = e.target.closest('.btn-edit');
            if (btnEdit) {
                const id = btnEdit.getAttribute('data-id');
                openModal('edit', id);
            }

            // B. LOGIC DELETE (BARU)
            const btnDelete = e.target.closest('.btn-delete');
            if (btnDelete) {
                const id = btnDelete.getAttribute('data-id');
                
                // Konfirmasi dulu agar aman
                const confirmDelete = confirm(`Apakah Anda yakin ingin menghapus dispenser ID: ${id} secara permanen?`);
                
                if (confirmDelete) {
                    try {
                        const res = await fetch(API_DELETE, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ id: id })
                        });

                        if (res.ok) {
                            alert("Data berhasil dihapus.");
                            fetchData(); // Refresh tabel
                        } else {
                            alert("Gagal menghapus data.");
                        }
                    } catch (err) {
                        console.error(err);
                        alert("Terjadi kesalahan koneksi.");
                    }
                }
            }
        });
    }

    // === PERBAIKAN PENTING: EVENT DELEGATION UNTUK TOMBOL EDIT ===
    // Kode ini diletakkan DI LUAR fungsi renderNodesTable (di scope utama DOMContentLoaded)
    // Fungsinya: Menangkap klik pada tabel, lalu cek apakah yang diklik tombol edit
    
    if (nodesTableBody) {
        nodesTableBody.addEventListener('click', (e) => {
            // Cek apakah elemen yang diklik adalah tombol edit (atau ikon di dalamnya)
            const btn = e.target.closest('.btn-edit');
            
            if (btn) {
                const id = btn.getAttribute('data-id');
                // Panggil fungsi buka modal edit
                openModal('edit', id);
            }
        });
    }

    // === LOGIKA OPEN MODAL (PASTIKAN BAGIAN INI SAMA) ===
    function openModal(mode, id = null) {
        modalForm.classList.add("show");
        
        if (mode === 'add') {
            modalTitle.textContent = "Tambah Dispenser Baru";
            formDispenser.reset();
            formMode.value = "add";
            
            // Mode Add: ID Bisa diedit
            inputId.removeAttribute("readonly"); 
            inputId.style.backgroundColor = "white";
            
        } else if (mode === 'edit') {
            modalTitle.textContent = "Edit Data Dispenser";
            formMode.value = "edit";
            
            // Cari data dispenser dari variable globalData berdasarkan ID
            const data = globalData.find(item => item.id === id);
            
            if (data) {
                // Isi form dengan data yang ada
                inputId.value = data.id;
                
                // Mode Edit: ID TIDAK Boleh diedit (Readonly)
                inputId.setAttribute("readonly", true); 
                inputId.style.backgroundColor = "#e9ecef"; // Abu-abu
                
                // Set dropdown dan input lain sesuai data
                inputGedung.value = data.gedung;
                inputLantai.value = data.lantai;
                inputLokasi.value = data.lokasi;
                inputStatus.value = data.aktif;
            } else {
                alert("Data tidak ditemukan!");
                modalForm.classList.remove("show");
            }
        }
    }

    // === 6. LOGIKA MODAL (ADD & EDIT) ===
    
    // Fungsi Buka Modal
    function openModal(mode, id = null) {
        modalForm.classList.add("show");
        
        if (mode === 'add') {
            modalTitle.textContent = "Tambah Dispenser Baru";
            formDispenser.reset();
            formMode.value = "add";
            inputId.removeAttribute("readonly"); // ID bisa diedit saat create
            inputId.style.backgroundColor = "white";
        } else if (mode === 'edit') {
            modalTitle.textContent = "Edit Data Dispenser";
            formMode.value = "edit";
            
            // Cari data berdasarkan ID
            const data = globalData.find(item => item.id === id);
            if (data) {
                inputId.value = data.id;
                inputId.setAttribute("readonly", true); // Buat atur apakah ID node bisa di edit saat sedang edit node
                inputId.style.backgroundColor = "#e9ecef"; // Visual feedback readonly
                
                inputGedung.value = data.gedung;
                inputLantai.value = data.lantai;
                inputLokasi.value = data.lokasi;
                inputStatus.value = data.aktif;
            }
        }
    }

    // Event Listeners Modal
    if(btnTambahDispenser) {
        btnTambahDispenser.addEventListener("click", () => openModal('add'));
    }
    
    if(btnCloseModal) {
        btnCloseModal.addEventListener("click", () => modalForm.classList.remove("show"));
    }
    
    window.addEventListener("click", (e) => {
        if (e.target === modalForm) modalForm.classList.remove("show");
    });

    // === 7. HANDLE SUBMIT FORM ===
    if(formDispenser) {
        formDispenser.addEventListener("submit", async (e) => {
            e.preventDefault();
    
            // Ambil values
            const payload = {
                id: inputId.value,
                gedung: inputGedung.value,
                lantai: inputLantai.value,
                lokasi: inputLokasi.value,
                aktif: inputStatus.value
            };
    
            const mode = formMode.value;
            const url = mode === 'add' ? API_ADD : API_EDIT;
    
            try {
                const res = await fetch(url, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
    
                if (res.ok) {
                    alert(`Berhasil ${mode === 'add' ? 'menambahkan' : 'mengupdate'} dispenser!`);
                    modalForm.classList.remove("show");
                    fetchData(); // Refresh data
                } else {
                    alert("Gagal menyimpan data.");
                }
            } catch (err) {
                console.error(err);
                alert("Error koneksi ke server.");
            }
        });
    }

    // === 8. LOGIN & NAVIGASI (Sama seperti sebelumnya) ===
    if(loginForm) {
        loginForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const username = document.getElementById("username").value;
            const role = document.getElementById("role").value;
            
            currentUser = { name: username, role: role };
            
            loginPage.style.display = "none";
            appContainer.style.display = "flex";
            userDisplay.textContent = `Halo, ${role}`;
    
            if (role === 'admin') {
                document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'block');
                renderNodesTable();
            } else {
                document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
            }
            fetchData(); 
            showPage("page-dashboard");
        });
    }

    if(logoutButton) {
        logoutButton.addEventListener("click", (e) => {
            e.preventDefault();
            currentUser = {};
            appContainer.style.display = "none";
            loginPage.style.display = "flex";
            loginForm.reset();
        });
    }

    navLinks.forEach(link => {
        link.addEventListener("click", (e) => {
            e.preventDefault();
            const pageId = link.getAttribute("data-page");
            if (pageId) showPage(pageId);
        });
    });

    function showPage(pageId) {
        document.querySelectorAll(".page-section").forEach(page => page.classList.remove("active"));
        document.getElementById(pageId).classList.add("active");
    }
    
    if(searchBar) searchBar.addEventListener("keyup", renderDashboard);
    if(filterStatus) filterStatus.addEventListener("change", renderDashboard);

});