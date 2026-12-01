// Saf parser doğrulaması (DB'ye dokunmaz): Sıcak Su ve Sakin Roster parserları.
// Çalıştırma: npx tsx scripts/verify-parsers.ts
import * as XLSX from "xlsx";
import { parseSicakSuWorkbook } from "../src/lib/excel/parseSicakSu";
import { parseRosterWorkbook } from "../src/lib/excel/parseRoster";
import { parseAidatDemirbasWorkbook } from "../src/lib/excel/parseAidatDemirbas";

function toBuffer(rows: unknown[][]): ArrayBuffer {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "S1");
  return XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

const sicakSuBuf = toBuffer([
  ["DAİRE NR.", "AYBAŞI SAYAÇ", "AYSONU SAYAÇ", "KULLANILAN M3", "M3 FİYATI", "SICAK SU PAYI TL"],
  ["D11-5", 426, 427, 1, 201, 201],
  ["B1.11-07", 218, 222, 4, 201, 804],
  // Alakasız özet tablo bitişte durulmalı:
  ["1.01.2026", 12525, 13055, 25580],
]);

const sicakSuRows = parseSicakSuWorkbook(sicakSuBuf);
console.log("Sıcak Su satırları:", sicakSuRows);
console.assert(sicakSuRows.length === 2, "Beklenen 2 satır (özet tablo dahil edilmemeli)");
console.assert(sicakSuRows[0].blockCode === "D11" && sicakSuRows[0].unitNo === 5, "D11-5 ayrıştırma hatalı");
console.assert(sicakSuRows[1].blockCode === "B1.11" && sicakSuRows[1].unitNo === 7, "B1.11-07 ayrıştırma hatalı");

const rosterBuf = toBuffer([
  ["Daire No", "Ad Soyad", "Telefon", "Rol"],
  ["B1.11-07", "Ayşe Yılmaz", "05551112233", "Ev Sahibi"],
  ["B1.11-07", "Mehmet Demir", "05339998877", "Kiracı"],
  ["D11-5", "Can Öz", "", "???"],
]);

const roster = parseRosterWorkbook(rosterBuf);
console.log("\nRoster satırları:", roster.rows);
console.log("Uyarılar:", roster.warnings);
console.assert(roster.rows.length === 2, "Tanınmayan rol satırı hariç 2 satır beklenir");
console.assert(roster.rows[0].role === "owner" && roster.rows[1].role === "tenant", "Rol eşleme hatalı");
console.assert(roster.warnings.some((w) => w.includes("???")), "Tanınmayan rol yakalanmalı");

// Başlığın iki satıra bölündüğü gerçek Sıcak Su dosyası düzeni: "DAİRE NR."
// alt satırda, "AYBAŞI/AYSONU/KULLANILAN/M3" üst satırda. Tek satıra bakan
// eski sütun tanıma sayaç ve m3 sütunlarını kaçırıyordu (Kasım 2026 yüklemesi).
const sicakSuIkiSatirBaslik = toBuffer([
  ["kasım  AYI  SICAK SU", null, null, null, null, null],
  ["KULLANIMLARI / MALİYETLERİ / DAİRELERE İSABET EDEN PAYLAR", null, null, null, null, null],
  [null, "AYBAŞI", "AYSONU", "KULLANILAN", "M3", "SICAK "],
  ["DAİRE NR.", "SAYAÇ", "SAYAÇ", "M3", "FİYATI", "SU PAYI TL"],
  ["B2.05A-01", 71, 71, 0, 161.6, 0],
  ["B2.05B-35", 95, 98, 3, 161.6, 484.8],
  [null, null, null, null, null, null],
  ["TOPLAM", null, null, 180, 161.6, 29088],
]);

const ikiSatir = parseSicakSuWorkbook(sicakSuIkiSatirBaslik);
console.log("\nİki satırlı başlık:", ikiSatir);
console.assert(ikiSatir.length === 2, "İki satırlı başlıkta 2 daire okunmalı (TOPLAM satırı hariç)");
console.assert(ikiSatir[1].daireNoRaw === "B2.05B-35", "Daire sırası/okuması hatalı");
console.assert(ikiSatir[1].aybasiSayac === 95, "Aybaşı sayaç okunamadı");
console.assert(ikiSatir[1].aysonuSayac === 98, "Aysonu sayaç okunamadı");
console.assert(ikiSatir[1].kullanilanM3 === 3, "Kullanılan m3 okunamadı");
console.assert(ikiSatir[1].m3Fiyati === 161.6, "M3 fiyatı okunamadı");
console.assert(ikiSatir[1].sicakSuPayiTl === 484.8, "Sıcak su payı okunamadı");
console.assert(ikiSatir[0].aysonuSayac === 71, "Sayaç farkı 0 olan daire de okunmalı");

// Gerçek Aidat/Demirbaş dosyası düzeni: aidat bölümünde "DEVİR AİDAT",
// "DEVİR DEMİRBAŞ", "ÖNCEKİ AY TAHSİLATI" ve "ÖNCEKİ AYDAN DEVİR" sütunları
// birlikte duruyor. Jenerik "DEVIR" eşleşmesi bunların hepsini aynı alana
// yazmaya çalışıyordu; her birinin doğru alana gittiği doğrulanır.
const aidatTamBaslik = toBuffer([
  ["KASIM AYI AİDAT TABLOSU", null, null, null, null, null, null, null, null, null, null, "KASIM AYI DEMİRBAŞ TABLOSU"],
  [
    "DAİRE NR.", "DEVİR AİDAT", "DEVİR DEMİRBAŞ", "ÖNCEKİ AY TAHSİLATI", "ÖNCEKİ AYDAN DEVİR",
    "GECİKME TAZMİNATI", "ISINMA DOĞALGAZ", "SICAK SU", "SABİT AİDAT", "TOPLAM",
    null, "ÖNCEKİ AYDAN DEVİR", "GECİKME TAZMİNATI", null, null, "TOPLAM",
  ],
  ["B2.05A-04", 3648.92, 0, 2690.41, 958.51, 47.93, 1726, 646.4, 3045, 6423.84, null, 120, 6, null, null, 126],
]);

const [aidatTam] = parseAidatDemirbasWorkbook(aidatTamBaslik);
console.log("\nAidat (tam başlık):", aidatTam);
console.assert(aidatTam.aidat.devirBorc === 3648.92, "DEVİR AİDAT -> devirBorc okunmalı");
console.assert(aidatTam.aidat.tahsilat === 2690.41, "ÖNCEKİ AY TAHSİLATI -> tahsilat okunmalı");
console.assert(aidatTam.aidat.devir === 958.51, "ÖNCEKİ AYDAN DEVİR, DEVİR DEMİRBAŞ ile karışmamalı");
console.assert(aidatTam.aidat.toplam === 6423.84, "Aidat toplamı hatalı");
console.assert(aidatTam.demirbas?.devir === 120 && aidatTam.demirbas?.toplam === 126, "Demirbaş bölümü hatalı");

// Eski dosya biçimi: "DEVİR AİDAT" ve "ÖNCEKİ AY TAHSİLATI" sütunları yok.
// Devir yine okunmalı, yeni iki alan null kalmalı (panelde satır gösterilmez).
const aidatEskiBaslik = toBuffer([
  ["DAİRE NR.", "ÖNCEKİ AYDAN DEVİR", "GECİKME TAZMİNATI", "ISINMA DOĞALGAZ", "SICAK SU", "SABİT AİDAT", "TOPLAM"],
  ["D11-5", 500, 25, 1726, 201, 2990, 5442],
]);

const [aidatEski] = parseAidatDemirbasWorkbook(aidatEskiBaslik);
console.log("\nAidat (eski başlık):", aidatEski);
console.assert(aidatEski.aidat.devir === 500, "Eski biçimde devir okunmalı");
console.assert(aidatEski.aidat.devirBorc === null, "Sütun yoksa devirBorc null olmalı");
console.assert(aidatEski.aidat.tahsilat === null, "Sütun yoksa tahsilat null olmalı");
console.assert(aidatEski.demirbas === null, "Demirbaş sütunları yokken demirbas null olmalı");

// Aynı dosyanın bir ay sonraki hâli: sütun adları elle değiştirilmiş ve
// "TAHSİLAT" yazım hatasıyla "TAHSLİAT" olmuş. Aynı kalemler yine doğru
// alanlara gitmeli (Kasım 2026'da bu yüzden iki satır boş kalmıştı).
const aidatYeniAdlar = toBuffer([
  ["KASIM AYI AİDAT TABLOSU", null, null, null, null, null, null, null, null, null, "KASIM AYI DEMİRBAŞ TABLOSU"],
  [
    "DAİRE NR.", "ÖNCEKİ AY AİDAT BORCU", "ÖNCEKİ AY BORCUNDAN TAHSLİAT", "ÖNCEKİ AYDAN DEVİR",
    "GECİKME TAZMİNATI", "ISINMA DOĞALGAZ", "SICAK SU", "SABİT AİDAT", "TOPLAM",
    null, "ÖNCEKİ AY DEMİRBAŞ BORCU", "ÖNCEKİ AY BORCUNDAN TAHSLİAT", "ÖNCEKİ AYDAN DEVİR",
    "GECİKME TAZMİNATI", null, null, "TOPLAM",
  ],
  ["B2.05A-04", 3648.92, 2690.41, 958.51, 47.93, 1726, 646.4, 3045, 6423.84, null, 300, 180, 120, 6, null, null, 126],
]);

const [aidatYeni] = parseAidatDemirbasWorkbook(aidatYeniAdlar);
console.log("\nAidat (yeni sütun adları):", aidatYeni);
console.assert(aidatYeni.aidat.devirBorc === 3648.92, "ÖNCEKİ AY AİDAT BORCU -> devirBorc okunmalı");
console.assert(aidatYeni.aidat.tahsilat === 2690.41, "ÖNCEKİ AY BORCUNDAN TAHSLİAT -> tahsilat okunmalı");
console.assert(aidatYeni.aidat.devir === 958.51, "ÖNCEKİ AYDAN DEVİR borç/ödeme ile karışmamalı");
console.assert(aidatYeni.aidat.gecikme === 47.93 && aidatYeni.aidat.sabit === 3045, "Diğer aidat kalemleri kaymamalı");
console.assert(aidatYeni.aidat.toplam === 6423.84, "Aidat toplamı hatalı");
console.assert(
  aidatYeni.demirbas?.devir === 120 && aidatYeni.demirbas?.gecikme === 6 && aidatYeni.demirbas?.toplam === 126,
  "Demirbaş bölümü, kendi borç/tahsilat sütunlarından etkilenmemeli",
);

// Demirbaş bölümü: borç/tahsilat sütunları ve "yeni demirbaş kalemi".
// Excel'de GECİKME ile TOPLAM arasında bu iş için ayrılmış boş sütunlar var;
// biri başlıklanıp tutar girildiğinde kalem olarak okunmalı, diğeri (başlığı
// olmayan) yoksayılmalı.
const demirbasYeniKalem = toBuffer([
  [
    "DAİRE NR.", "ÖNCEKİ AY AİDAT BORCU", "ÖNCEKİ AY BORCUNDAN TAHSLİAT", "ÖNCEKİ AYDAN DEVİR",
    "GECİKME TAZMİNATI", "ISINMA DOĞALGAZ", "SICAK SU", "SABİT AİDAT", "TOPLAM",
    null, "ÖNCEKİ AY DEMİRBAŞ BORCU", "ÖNCEKİ AY BORCUNDAN TAHSLİAT", "ÖNCEKİ AYDAN DEVİR",
    "GECİKME TAZMİNATI", "ÇATI YENİLEME", null, "TOPLAM",
  ],
  ["B2.05A-04", 3648.92, 2690.41, 958.51, 47.93, 1726, 646.4, 3045, 6423.84, null, 300, 180, 120, 6, 1500, null, 1626],
]);

const [dYeni] = parseAidatDemirbasWorkbook(demirbasYeniKalem);
console.log("\nDemirbaş (yeni kalem):", dYeni.demirbas);
console.assert(dYeni.demirbas?.devirBorc === 300, "ÖNCEKİ AY DEMİRBAŞ BORCU okunmalı");
console.assert(dYeni.demirbas?.tahsilat === 180, "Demirbaş tahsilatı okunmalı");
console.assert(dYeni.demirbas?.devir === 120, "Demirbaş devri borç/tahsilat ile karışmamalı");
console.assert(dYeni.demirbas?.gecikme === 6, "Demirbaş gecikmesi hatalı");
console.assert(dYeni.demirbas?.toplam === 1626, "Demirbaş toplamı hatalı");
console.assert(dYeni.demirbas?.yeniKalemler.length === 1, "Başlıksız sütun kalem sayılmamalı");
console.assert(
  dYeni.demirbas?.yeniKalemler[0].aciklama === "ÇATI YENİLEME" &&
    dYeni.demirbas?.yeniKalemler[0].tutar === 1500,
  "Yeni kalem açıklaması özgün hâliyle ve tutarıyla okunmalı",
);
console.assert(dYeni.aidat.devirBorc === 3648.92 && dYeni.aidat.tahsilat === 2690.41, "Aidat bölümü etkilenmemeli");

// Yeni kalem sütunu hiç yokken boş dizi dönmeli ("o ay kalem yok"), null değil.
const [dKalemsiz] = parseAidatDemirbasWorkbook(aidatYeniAdlar);
console.assert(dKalemsiz.demirbas?.yeniKalemler.length === 0, "Kalem sütunu yoksa boş dizi olmalı");

// Aralık 2026 dosya düzeni: 4 blok TEK sayfada, başlık YALNIZCA BİR KEZ, bloklar
// arası birkaç tamamen boş satır. Boş satırda durulursa yalnızca ilk blok okunur
// (Aralık'ta tam olarak bu oldu: sadece B2.05A yüklendi).
const AIDAT_BASLIK = [
  "DAİRE NR.", "ÖNCEKİ AY AİDAT BORCU", "ÖNCEKİ AY BORCUNDAN TAHSLİAT", "ÖNCEKİ AYDAN DEVİR",
  "GECİKME TAZMİNATI", "ISINMA DOĞALGAZ", "SICAK SU", "SABİT AİDAT", "TOPLAM",
  null, "ÖNCEKİ AY DEMİRBAŞ BORCU", "ÖNCEKİ AY BORCUNDAN TAHSLİAT", "ÖNCEKİ AYDAN DEVİR",
  "GECİKME TAZMİNATI", "HASTA RAMPASI", null, "TOPLAM",
];
const veriSatiri = (daire: string, rampa: number) =>
  [daire, 3648.92, 2690.41, 958.51, 47.93, 1726, 646.4, 3045, 6423.84, null, 300, 180, 120, 6, rampa, null, 1626];

const bosSatirliBloklar = toBuffer([
  ["ARALIK AYI AİDAT TABLOSU - SON ÖDEME TARİHİ 31.12.2026"],
  AIDAT_BASLIK,
  veriSatiri("B2.05A-01", 0),
  veriSatiri("B2.05A-02", 0),
  [], [], [],
  veriSatiri("B2.05B-19", 0),
  veriSatiri("B2.05B-20", 0),
  [], [], [],
  veriSatiri("D11-1", 1375),
  [], [],
  ["IBAN: TR00 0000 0000 0000"],
  veriSatiri("D11-2", 1375),
]);

const bosSatirliRows = parseAidatDemirbasWorkbook(bosSatirliBloklar);
console.log(
  "\nBoş satırla ayrılmış bloklar:",
  bosSatirliRows.map((r) => r.daireNoRaw),
);
console.assert(bosSatirliRows.length === 5, "Boş satırlar bloğu bitirmemeli; 5 satır beklenir");
console.assert(
  new Set(bosSatirliRows.map((r) => r.blockCode)).size === 3,
  "Üç bloğun tamamı okunmalı (B2.05A, B2.05B, D11)",
);
console.assert(
  !bosSatirliRows.some((r) => r.daireNoRaw === "D11-2"),
  "Dipnot (IBAN) satırından sonrası okunmamalı",
);
console.assert(
  bosSatirliRows.find((r) => r.daireNoRaw === "D11-1")?.demirbas?.yeniKalemler[0].tutar === 1375,
  "Yeni kalem yalnızca sonraki bloklarda doluysa da okunmalı",
);

// Tekrarlayan başlıklı eski düzen: boş satır atlamak satırları İKİ KEZ okumamalı.
const tekrarBaslikli = toBuffer([
  AIDAT_BASLIK,
  veriSatiri("B2.05A-01", 0),
  [],
  AIDAT_BASLIK,
  veriSatiri("B2.05B-19", 0),
]);

const tekrarRows = parseAidatDemirbasWorkbook(tekrarBaslikli);
console.log("\nTekrarlayan başlıklı bloklar:", tekrarRows.map((r) => r.daireNoRaw));
console.assert(tekrarRows.length === 2, "Tekrarlayan başlıkta satırlar iki kez okunmamalı");

// Sıcak Su tutar sütununun adı aylar arasında elle değişiyor: Aralık 2026'da
// "SICAK SU PAYI TL" yerine "SICAK SU AİDATI" yazılmıştı. Tanınmayınca her
// daireye sessizce 0 TL yazıldı ve yükleme başarılı göründü.
const ssAidatiBaslik = toBuffer([
  ["DAİRE NR.", "AYBAŞI SAYAÇ", "AYSONU SAYAÇ", "KULLANILAN M3", "M3 FİYATI", "SICAK SU AİDATI"],
  ["B2.05A-01", 71, 72, 1, 213, 213],
  ["D11-5", 429, 431, 2, 213, 426],
]);

const ssAidati = parseSicakSuWorkbook(ssAidatiBaslik);
console.log("\nSıcak Su (\"SICAK SU AİDATI\" başlığı):", ssAidati);
console.assert(ssAidati.length === 2, "İki satır okunmalı");
console.assert(ssAidati[0].sicakSuPayiTl === 213, "\"SICAK SU AİDATI\" tutar sütunu olarak okunmalı");
console.assert(ssAidati[1].sicakSuPayiTl === 426, "Tutar satır satır doğru okunmalı");
console.assert(ssAidati[0].m3Fiyati === 213, "\"M3 FİYATI\" tutar sütunuyla karışmamalı");
console.assert(ssAidati[0].kullanilanM3 === 1, "Diğer sütunlar kaymamalı");

// Tutar sütunu hiç tanınmazsa 0 TL yazmak yerine satır DÖNDÜRÜLMEMELİ; yükleme
// ekranı "sütun başlıklarını kontrol edin" hatası verir.
const ssTutarsiz = toBuffer([
  ["DAİRE NR.", "AYBAŞI SAYAÇ", "AYSONU SAYAÇ", "KULLANILAN M3", "M3 FİYATI"],
  ["B2.05A-01", 71, 72, 1, 213],
]);
console.assert(
  parseSicakSuWorkbook(ssTutarsiz).length === 0,
  "Tutar sütunu yokken sessizce 0 TL'lik satır üretilmemeli",
);

// Ödeme sütununun adı üçüncü kez değişti: "ÖNCEKİ AY TAHSİLATI" ->
// "ÖNCEKİ AY BORCUNDAN TAHSLİAT" -> "ÖNCEKİ AY AİDAT BORCU İÇİN YAPTIĞINIZ
// ÖDEME". Yeni adda TAHS geçmediği ve BORC geçtiği için sütun borç sütunu
// sanılıp düşüyordu; panelde "Yaptığınız Ödeme" satırı hiç görünmüyordu.
const odemeBaslikli = toBuffer([
  ["ARALIK AYI AİDAT TABLOSU - SON ÖDEME TARİHİ 31.12.2026"],
  [
    "DAİRE NR.", "ÖNCEKİ AY AİDAT BORCU", "ÖNCEKİ AY AİDAT BORCU İÇİN YAPTIĞINIZ ÖDEME",
    "ÖNCEKİ AYDAN DEVİR", "GECİKME TAZMİNATI", "ISINMA DOĞALGAZ", "SICAK SU", "SABİT AİDAT", "TOPLAM",
    null, "ÖNCEKİ AY DEMİRBAŞ BORCU", "ÖNCEKİ AY DEMİRBAŞ BORCU İÇİN YAPTIĞINIZ ÖDEME",
    "ÖNCEKİ AYDAN DEVİR", "GECİKME TAZMİNATI", "HASTA RAMPASI", null, "TOPLAM",
  ],
  ["D11-18", 9411.35, 0, 9411.35, 470.57, 1347.05, 426.6, 2490, 14145.57, null, 2249.53, 0, 2249.53, 112.48, 1375, null, 3737.01],
  ["B2.05A-01", 4716, 4716, 0, 0, 2928.36, 213.3, 2990, 6131.66, null, 0, 0, 0, 0, 0, null, 0],
]);

const [odemeD11, odemeB2] = parseAidatDemirbasWorkbook(odemeBaslikli);
console.log("\nAidat (\"YAPTIĞINIZ ÖDEME\" başlığı):", odemeD11.aidat, odemeD11.demirbas);
console.assert(odemeD11.aidat.tahsilat === 0, "Ödeme sütunu null kalmamalı (0 ödeme de gösterilmeli)");
console.assert(odemeB2.aidat.tahsilat === 4716, "Aidat ödemesi okunmalı");
console.assert(odemeB2.aidat.devirBorc === 4716, "Borç sütunu ödeme sütunuyla karışmamalı");
console.assert(odemeD11.aidat.devir === 9411.35, "ÖNCEKİ AYDAN DEVİR kaymamalı");
console.assert(odemeD11.aidat.toplam === 14145.57, "Aidat toplamı hatalı");
console.assert(odemeD11.demirbas?.tahsilat === 0, "Demirbaş ödeme sütunu da okunmalı");
console.assert(odemeD11.demirbas?.devirBorc === 2249.53, "Demirbaş borcu ödemeyle karışmamalı");
console.assert(odemeD11.demirbas?.devir === 2249.53 && odemeD11.demirbas?.gecikme === 112.48, "Demirbaş kalemleri kaymamalı");
console.assert(
  odemeD11.demirbas?.yeniKalemler.length === 1 && odemeD11.demirbas?.yeniKalemler[0].tutar === 1375,
  "HASTA RAMPASI kalemi okunmalı",
);
console.assert(
  odemeD11.demirbas?.yeniKalemler[0].aciklama === "HASTA RAMPASI",
  "Kalem açıklaması özgün hâliyle saklanmalı",
);

console.log("\nTüm assertion'lar geçti (hata görünmüyorsa).");
