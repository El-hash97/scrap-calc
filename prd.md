📄 Product Requirements Document (PRD)
Scrap Monitoring System — PT TMMIN Casting Division

Versi: 1.0
Platform: Mobile-friendly Web App
Tanggal: 28 April 2026

1. Overview
Aplikasi pencatatan dan pendataan scrap beli harian yang memungkinkan operator mencatat berat aktual timbangan, lalu membandingkannya dengan berat dari surat pengantar truk yang datang belakangan. Tujuan utama adalah mencegah kerugian akibat selisih berat yang tidak terdeteksi.

2. User Roles
RoleAksesAdminInput, edit, hapus semua data, kelola user, lihat semua dashboardOperatorInput data shift sendiri, lihat dashboard, tidak bisa hapus/edit data lain

3. Data Master
Jenis Scrap:

Harapan Jaya
Hyundai
AMS
Stamping
SPH

Team:

Red
White

Shift: Pagi / Siang / Malam (atau sesuai sistem shift PT)
Satuan Berat: kg dan ton, dengan konversi otomatis (1 ton = 1.000 kg)

4. Core Features

F-01 · Autentikasi & Login

Login menggunakan username dan password
Session tersimpan di browser (tidak perlu login ulang tiap buka app)
Admin dapat membuat, menonaktifkan, dan mereset password user
Setiap aksi tercatat dengan identitas user (audit trail sederhana)


F-02 · Input Data Aktual Scrap
Operator menginput data setiap kali scrap datang dan ditimbang.
Field yang diinput:

Tanggal & waktu kedatangan (auto-fill, bisa diubah)
Shift ( Day / Night )
Team (Red / White)
Jenis scrap (pilih dari dropdown)
Berat aktual timbangan (input angka, pilih satuan kg atau ton)
Catatan opsional

Behaviour:

Satu sesi kedatangan bisa berisi beberapa jenis scrap sekaligus
Data tersimpan dengan status "Menunggu Surat Pengantar"
Timestamp dan username yang input otomatis tercatat


F-03 · Input Surat Pengantar (Delayed Entry)
Fitur terpisah untuk menginput data berat dari surat pengantar truk yang bisa datang hingga 5 jam atau lebih setelah scrap tiba.
Field yang diinput:

Nomor surat pengantar
Tanggal surat
Jenis scrap (harus cocok dengan entri aktual)
Berat menurut pengirim (kg atau ton)
Link ke entri aktual yang bersangkutan (pilih dari daftar entri pending)

Behaviour:

Setelah surat diinput dan dicocokkan, status entri berubah menjadi "Lengkap"
Sistem otomatis menghitung selisih dan menampilkan status komparasi
Entri yang belum dicocokkan setelah 24 jam akan diberi flag "Overdue"


F-04 · Komparasi Aktual vs Pengirim
Setelah surat pengantar diinput, sistem menampilkan hasil perbandingan secara otomatis.
Output komparasi:

Berat aktual (timbangan operator)
Berat pengirim (surat pengantar)
Selisih = Aktual − Pengirim (positif = lebih berat, negatif = kurang)
Persentase selisih

Status otomatis berdasarkan threshold:
StatusKondisi✅ SesuaiSelisih ≤ 1%⚠️ Perlu PerhatianSelisih 1% – 3%🔴 Selisih SignifikanSelisih > 3%
Threshold dapat diubah oleh Admin di pengaturan.

F-05 · Dashboard
Tampilan Utama (Harian):

Bar chart side-by-side per jenis scrap: berat aktual vs berat pengirim
Total berat masuk hari ini per team (Red / White)
Jumlah entri pending (belum ada surat pengantar)
Jumlah entri dengan selisih signifikan (🔴)

Tampilan Historis (Multi-hari):

Filter rentang waktu: 7 hari / 14 hari / 30 hari / custom
Filter per team: Red / White / Semua
Bar chart kumulatif per jenis scrap
Tabel selisih kumulatif — untuk monitor potensi kerugian total
Tren selisih per jenis scrap dari waktu ke waktu

Filter tersedia: Tanggal, Jenis Scrap, Team, Shift, Status Komparasi

F-06 · Notifikasi & Flag

Badge merah di menu untuk entri yang belum dicocokkan > 24 jam
Highlight otomatis pada baris dengan selisih signifikan di semua tabel
Summary harian otomatis: total selisih hari ini per jenis scrap


F-07 · Export Data

Export tabel ke format CSV atau Excel (.xlsx)
Bisa export per hari, per rentang tanggal, atau per team
Kolom export: Tanggal, Shift, Team, Jenis Scrap, Berat Aktual, Berat Pengirim, Selisih, Status, No. Surat Pengantar, User Input


5. Non-Functional Requirements
AspekKetentuanPlatformMobile-friendly web app, responsif di layar HP & PCPerformaLoad dashboard < 3 detikPenyimpananData tersimpan di browser (localStorage) untuk v1.0 — bisa migrasi ke server/database di v2.0OfflineInput data tetap bisa dilakukan tanpa internet (PWA-ready di v2.0)KeamananPassword di-hash, session timeout setelah tidak aktif 8 jam

6. Out of Scope (v1.0)

Kalkulasi nilai rupiah / harga per kg
Integrasi dengan sistem ERP atau SAP
Notifikasi push / WhatsApp
Foto surat pengantar (upload gambar)
Barcode / QR scan

Fitur-fitur ini dapat dipertimbangkan untuk v2.0 berdasarkan feedback penggunaan.

7. Prioritas Development
FaseFiturFase 1Login (F-01), Input Aktual (F-02), Dashboard dasar (F-05)Fase 2Input Surat Pengantar (F-03), Komparasi (F-04)Fase 3Flag & Notifikasi (F-06), Export (F-07), Dashboard historis lengkap