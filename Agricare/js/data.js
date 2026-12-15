/* ==========================================================================
   AgriCare — Verified Agricultural Knowledge Base & Datasets
   ========================================================================== */
(function (global) {
  'use strict';

  const WEATHER_LOCATIONS = {
    'সিলেট': { latitude: 24.8949, longitude: 91.8687 },
    'সুনামগঞ্জ': { latitude: 25.0658, longitude: 91.3950 },
    'কুড়িগ্রাম': { latitude: 25.8072, longitude: 89.6295 },
    'বগুড়া': { latitude: 24.8481, longitude: 89.3730 },
    'বরিশাল': { latitude: 22.7010, longitude: 90.3535 },
    'রাজশাহী': { latitude: 24.3745, longitude: 88.6042 },
    'ঢাকা': { latitude: 23.8103, longitude: 90.4125 },
    'খুলনা': { latitude: 22.8456, longitude: 89.5403 },
    'রংপুর': { latitude: 25.7439, longitude: 89.2752 },
    'চট্টগ্রাম': { latitude: 22.3569, longitude: 91.7832 }
  };

  /* 12-Class Crop Pathology Knowledge Base */
  const DISEASE_KB = [
    {
      id: 'rice-blast',
      crop: 'ধান',
      bnName: 'ধানের ব্লাস্ট রোগ',
      enName: 'Rice Blast (Pyricularia oryzae)',
      confidenceDefault: 94,
      severity: 'high',
      severityLabel: 'উচ্চ ঝুঁকি',
      keywords: ['ব্লাস্ট', 'চোখ', 'দাগ', 'শিষ', 'blast', 'paddy'],
      symptoms: 'পাতায় চোখের আকৃতির ধূসর-সাদা দাগ এবং শিষের গোড়া পচে সাদা চিটা হয়ে যায়।',
      activeIngredient: 'Tricyclazole 75% WP',
      dosagePerLiter: 0.8,
      dosageUnit: 'গ্রাম',
      waterPerDecimal: 2.0,
      organicRemedy: 'সুষম ইউরিয়া ও পটাশ সার ব্যবহার করুন, আক্রান্ত নাড়া পুড়িয়ে ফেলুন এবং জমিতে পানি ধরে রাখুন।',
      prevention: 'ব্লাস্ট সহনশীল জাত (যেমন ব্রি ধান২৮-এর বদলে ব্রি ধান৮৯ বা ব্রি ধান৯২) চাষ করুন এবং বীজ শোধন করুন।',
      phiDays: 15
    },
    {
      id: 'rice-bacterial-blight',
      crop: 'ধান',
      bnName: 'ধানের ব্যাকটেরিয়াল লিফ ব্লাইট (BLB)',
      enName: 'Bacterial Leaf Blight',
      confidenceDefault: 91,
      severity: 'high',
      severityLabel: 'মাঝারি-উচ্চ',
      keywords: ['পোড়া', 'হলুদ', 'কিনারা', 'খৈ', 'blb'],
      symptoms: 'পাতার কিনারা বরাবর জলছাপ দাগ পড়ে, পরে পাতা শুকিয়ে খড়ের মতো হয়ে যায়।',
      activeIngredient: 'Copper Oxychloride 50% WP + Streptomycin',
      dosagePerLiter: 2.0,
      dosageUnit: 'গ্রাম',
      waterPerDecimal: 2.0,
      organicRemedy: 'ইউরিয়া সার প্রয়োগ সাময়িক বন্ধ রাখুন এবং প্রতি শতাংশে ৬০ গ্রাম এমওপি (পটাশ) প্রয়োগ করুন।',
      prevention: 'ঝড়-বৃষ্টির পর জমির পানি বের করে দিন এবং আক্রান্ত জমি থেকে অন্য জমিতে পানি যাওয়া বন্ধ করুন।',
      phiDays: 14
    },
    {
      id: 'rice-brown-spot',
      crop: 'ধান',
      bnName: 'ধানের বাদামী দাগ রোগ',
      enName: 'Rice Brown Spot',
      confidenceDefault: 89,
      severity: 'medium',
      severityLabel: 'মাঝারি ঝুঁকি',
      keywords: ['বাদামী', 'তিল', 'brown spot'],
      symptoms: 'পাতায় তিলের দানার মতো গোল বা ডিম্বাকার বাদামী দাগ পড়ে।',
      activeIngredient: 'Propiconazole 25% EC',
      dosagePerLiter: 1.0,
      dosageUnit: 'মিলি',
      waterPerDecimal: 2.0,
      organicRemedy: 'জমিতে জৈব সার, পটাশ ও জিংক সার নিশ্চিত করুন; মাটির উর্বরতা বাড়ান।',
      prevention: 'রোগমুক্ত বীজ ব্যবহার করুন এবং বপনের আগে বীজ শোধন করুন।',
      phiDays: 15
    },
    {
      id: 'rice-sheath-blight',
      crop: 'ধান',
      bnName: 'ধানের খোলপোড়া রোগ',
      enName: 'Rice Sheath Blight',
      confidenceDefault: 90,
      severity: 'high',
      severityLabel: 'উচ্চ ঝুঁকি',
      keywords: ['খোল', 'পচা', 'sheath'],
      symptoms: 'পানির স্তরের ওপর গাছের খোলে সাপের চামড়ার মতো ছোপ ছোপ বাদামী-ধূসর দাগ পড়ে।',
      activeIngredient: 'Azoxystrobin 20% + Difenoconazole 12.5% SC',
      dosagePerLiter: 1.0,
      dosageUnit: 'মিলি',
      waterPerDecimal: 2.0,
      organicRemedy: 'আক্রান্ত গাছের নিচের পাতা ও আগাছা পরিষ্কার করে সূর্যের আলো প্রবেশ করতে দিন।',
      prevention: 'ঘন করে চারা রোপণ করবেন না; সারি থেকে সারির দূরত্ব বজায় রাখুন।',
      phiDays: 14
    },
    {
      id: 'rice-tungro',
      crop: 'ধান',
      bnName: 'ধানের টুংরো ভাইরাস রোগ',
      enName: 'Rice Tungro Disease',
      confidenceDefault: 88,
      severity: 'high',
      severityLabel: 'উচ্চ ঝুঁকি',
      keywords: ['টুংরো', 'খাটো', 'কমলা', 'সবুজ পাতা ফড়িং'],
      symptoms: 'পাতা হলুদ-কমলা হয়ে যায়, গাছ খাটো হয়ে থাকে এবং কুশি কম হয়। সবুজ পাতা ফড়িং এর বাহক।',
      activeIngredient: 'Imidacloprid 20% SL (বাহক পোকা দমনে)',
      dosagePerLiter: 0.5,
      dosageUnit: 'মিলি',
      waterPerDecimal: 2.0,
      organicRemedy: 'আক্রান্ত গাছ শিকড়সহ তুলে মাটিতে পুঁতে ফেলুন এবং আলোর ফাঁদ ব্যবহার করুন।',
      prevention: 'বীজতলা মশারি জাল দিয়ে ঢেকে রাখুন এবং সহনশীল জাত চাষ করুন।',
      phiDays: 14
    },
    {
      id: 'potato-late-blight',
      crop: 'আলু',
      bnName: 'আলুর নাবী ধসা (মড়ক) রোগ',
      enName: 'Potato Late Blight (Phytophthora infestans)',
      confidenceDefault: 95,
      severity: 'high',
      severityLabel: 'জরুরি সতর্কতা',
      keywords: ['নাবী', 'ধসা', 'মড়ক', 'আলু', 'কুয়াশা', 'blight'],
      symptoms: 'পাতার কিনারায় জলছাপ কালচে দাগ, ভোরবেলা পাতার নিচে সাদা ছত্রাকের আস্তরণ দেখা যায়।',
      activeIngredient: 'Mancozeb 64% + Metalaxyl 8% WP',
      dosagePerLiter: 2.0,
      dosageUnit: 'গ্রাম',
      waterPerDecimal: 2.5,
      organicRemedy: 'আক্রান্ত পাতা ও ডগা দ্রুত জমি থেকে সরিয়ে মাটিতে পুঁতে দিন; কুয়াশার সময় সেচ বন্ধ রাখুন।',
      prevention: 'কুয়াশাচ্ছন্ন ও মেঘলা আবহাওয়ায় ৭ দিন পরপর প্রতিরোধমূলক ছত্রাকনাশক স্প্রে করুন।',
      phiDays: 10
    },
    {
      id: 'potato-early-blight',
      crop: 'আলু',
      bnName: 'আলুর আগাম ধসা রোগ',
      enName: 'Potato Early Blight',
      confidenceDefault: 90,
      severity: 'medium',
      severityLabel: 'মাঝারি ঝুঁকি',
      keywords: ['আগাম', 'গোল দাগ', 'চাকা'],
      symptoms: 'পুরনো নিচের পাতায় বাদামী রঙের গোলাকার বলয়যুক্ত (টার্গেট রিং) দাগ দেখা যায়।',
      activeIngredient: 'Mancozeb 80% WP',
      dosagePerLiter: 2.0,
      dosageUnit: 'গ্রাম',
      waterPerDecimal: 2.5,
      organicRemedy: 'গাছের গোড়ায় পর্যাপ্ত জৈব সার ও সুষম পটাশ দিন এবং নিচের শুকনো পাতা ছাঁটাই করুন।',
      prevention: 'প্রতি বছর একই জমিতে আলু বা টমেটো চাষ না করে শস্য পর্যায় অনুসরণ করুন।',
      phiDays: 7
    },
    {
      id: 'tomato-leaf-curl',
      crop: 'টমেটো',
      bnName: 'টমেটোর পাতা কোঁকড়ানো ভাইরাস',
      enName: 'Tomato Yellow Leaf Curl Virus (TYLCV)',
      confidenceDefault: 93,
      severity: 'high',
      severityLabel: 'উচ্চ ঝুঁকি',
      keywords: ['কোঁকড়ানো', 'টমেটো', 'সাদা মাছি', 'curl'],
      symptoms: 'কচি পাতা ছোট হয়ে উপরের দিকে বা নিচের দিকে কুঁকড়ে যায় এবং কিনারা হলুদ হয়। সাদা মাছি এ রোগ ছড়ায়।',
      activeIngredient: 'Thiamethoxam 25% WG (বাহক সাদা মাছি দমনে)',
      dosagePerLiter: 0.5,
      dosageUnit: 'গ্রাম',
      waterPerDecimal: 2.0,
      organicRemedy: 'হলুদ আঠালো ফাঁদ (Yellow Sticky Trap) বসান, নিম তেল ৫ মিলি/লিটার স্প্রে করুন এবং আক্রান্ত গাছ তুলে ফেলুন।',
      prevention: 'নাইলন নেট দিয়ে চারা তৈরি করুন এবং ভাইরাস প্রতিরোধী হাইব্রিড জাত লাগান।',
      phiDays: 7
    },
    {
      id: 'tomato-early-blight',
      crop: 'টমেটো',
      bnName: 'টমেটোর আগাম ধসা ও পাতা পচা',
      enName: 'Tomato Early Blight',
      confidenceDefault: 89,
      severity: 'medium',
      severityLabel: 'মাঝারি ঝুঁকি',
      keywords: ['টমেটো দাগ', 'পচা', 'কালো দাগ'],
      symptoms: 'পাতা, কাণ্ড ও ফলে গাঢ় বাদামী চাকা দাগ পড়ে এবং পাতা ঝরে যায়।',
      activeIngredient: 'Carbendazim 50% WP',
      dosagePerLiter: 1.5,
      dosageUnit: 'গ্রাম',
      waterPerDecimal: 2.0,
      organicRemedy: 'গাছের গোড়ার মাটি খড় দিয়ে ঢেকে (মালচিং) দিন যাতে বৃষ্টির ছিটা পাতায় না লাগে।',
      prevention: 'মাচা তৈরি করে গাছ মাটি থেকে উপরে রাখুন এবং আগাছা পরিষ্কার রাখুন।',
      phiDays: 10
    },
    {
      id: 'chili-anthracnose',
      crop: 'মরিচ',
      bnName: 'মরিচের অ্যানথ্রাকনোজ / ফল পচা রোগ',
      enName: 'Chili Anthracnose (Die-back)',
      confidenceDefault: 90,
      severity: 'medium',
      severityLabel: 'মাঝারি ঝুঁকি',
      keywords: ['মরিচ', 'ফল পচা', 'আগা মরা'],
      symptoms: 'পাকা ও কাঁচা মরিচে ডেবে যাওয়া কালো দাগ পড়ে এবং ডগা উপর থেকে শুকিয়ে মরে যায়।',
      activeIngredient: 'Propiconazole 25% EC',
      dosagePerLiter: 1.0,
      dosageUnit: 'মিলি',
      waterPerDecimal: 2.0,
      organicRemedy: 'আক্রান্ত মরিচ ও শুকনো ডগা তুলে জমি থেকে দূরে পুঁতে ফেলুন; ছাই বা ট্রাইকোডার্মা ব্যবহার করুন।',
      prevention: 'বীজ বপনের আগে গরম পানি বা ছত্রাকনাশক দিয়ে শোধন করে নিন।',
      phiDays: 10
    },
    {
      id: 'brinjal-shoot-borer',
      crop: 'বেগুন',
      bnName: 'বেগুনের ডগা ও ফল ছিদ্রকারী পোকা',
      enName: 'Brinjal Shoot & Fruit Borer',
      confidenceDefault: 92,
      severity: 'high',
      severityLabel: 'উচ্চ ঝুঁকি',
      keywords: ['বেগুন', 'ছিদ্র', 'ডগা', 'পোকা', 'borer'],
      symptoms: 'গাছের কচি ডগা নেতিয়ে ঝুলে পড়ে এবং বেগুনের ভেতরে ছিদ্র ও কীড়া পাওয়া যায়।',
      activeIngredient: 'Emamectin Benzoate 5% SG',
      dosagePerLiter: 1.0,
      dosageUnit: 'গ্রাম',
      waterPerDecimal: 2.0,
      organicRemedy: 'প্রতি শতাংশে ২-৩টি সেক্স ফেরোমন ফাঁদ বসান এবং আক্রান্ত ডগা কেটে ধ্বংস করুন।',
      prevention: 'নিম খৈল প্রয়োগ করুন এবং জৈব বালাইনাশক ব্যবহারকে অগ্রাধিকার দিন।',
      phiDays: 7
    },
    {
      id: 'healthy-leaf',
      crop: 'ধান',
      bnName: 'সুস্থ ও সবল ফসল (রোগমুক্ত)',
      enName: 'Healthy Crop Leaf',
      confidenceDefault: 97,
      severity: 'healthy',
      severityLabel: 'সম্পূর্ণ সুস্থ',
      keywords: ['সুস্থ', 'ভালো', 'সবুজ', 'healthy'],
      symptoms: 'পাতায় কোনো ছত্রাক, ব্যাকটেরিয়া বা পোকার ক্ষতির চিহ্ন নেই।',
      activeIngredient: 'কোনো কীটনাশকের প্রয়োজন নেই',
      dosagePerLiter: 0,
      dosageUnit: 'মিলি',
      waterPerDecimal: 0,
      organicRemedy: 'সুষম সার ও নিয়মিত পরিমিত সেচ অব্যাহত রাখুন। জমিতে পারচিং (ডাল পুঁতে দেওয়া) চালু রাখুন।',
      prevention: 'সপ্তাহে অন্তত ২ দিন জমির চারপাশ ঘুরে পাতা ও গাছের গোড়া পর্যবেক্ষণ করুন।',
      phiDays: 0
    }
  ];

  /* 25-Entry DAE Pesticide Registration Dataset + Fake/Banned test cases */
  const DAE_PESTICIDES = [
    { ap: 'AP-1042', status: 'authentic', generic: 'Tricyclazole 75% WP', brand: 'ট্রুপার / ব্ল্যাস্টিন সমমান', target: 'ধানের ব্লাস্ট রোগ', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 15, note: 'কৃষি সম্প্রসারণ অধিদপ্তর (DAE) অনুমোদিত ছত্রাকনাশক।' },
    { ap: 'AP-2088', status: 'authentic', generic: 'Mancozeb 64% + Metalaxyl 8% WP', brand: 'রিডোমিল গোল্ড / করমিল সমমান', target: 'আলু ও টমেটোর নাবী ধসা (মড়ক)', whoClass: 'III (নীল — সামান্য বিষাক্ত)', phi: 10, note: 'শীতকালীন কুয়াশায় মড়ক প্রতিরোধে DAE অনুমোদিত।' },
    { ap: 'AP-3115', status: 'authentic', generic: 'Imidacloprid 20% SL', brand: 'টিডো / অ্যাডমায়ার সমমান', target: 'ধানের বাদামী গাছফড়িং ও জাব পোকা', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 14, note: 'মৌমাছির সুরক্ষায় পড়ন্ত বিকেলে স্প্রে করুন।' },
    { ap: 'AP-4020', status: 'authentic', generic: 'Emamectin Benzoate 5% SG', brand: 'প্রোক্লেইম / ওয়ান্ডার সমমান', target: 'বেগুনের ডগা ছিদ্রকারী ও লেদা পোকা', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 7, note: 'জৈব-উদ্ভূত আধুনিক কীটনাশক।' },
    { ap: 'AP-5091', status: 'authentic', generic: 'Azoxystrobin 20% + Difenoconazole 12.5% SC', brand: 'অ্যামিস্টার টপ সমমান', target: 'ধানের খোলপোড়া ও সবজির দাগ রোগ', whoClass: 'III (নীল — সামান্য বিষাক্ত)', phi: 14, note: 'বিস্তৃত পরিসরের অনুমোদিত ছত্রাকনাশক।' },
    { ap: 'AP-1105', status: 'authentic', generic: 'Chlorantraniliprole 18.5% SC', brand: 'কোরাযেন সমমান', target: 'ধানের মাজরা পোকা ও পাতা মোড়ানো পোকা', whoClass: 'U (সবুজ — কম ঝুঁকিপূর্ণ)', phi: 14, note: 'উপকারী পোকার জন্য তুলনামূলক নিরাপদ।' },
    { ap: 'AP-1140', status: 'authentic', generic: 'Thiamethoxam 25% WG', brand: 'অ্যাকতারা সমমান', target: 'টমেটো ও মরিচের সাদা মাছি ও শোষক পোকা', whoClass: 'III (নীল — সামান্য বিষাক্ত)', phi: 7, note: 'চারা ও ফুল অবস্থায় পরিমিত মাত্রায় ব্যবহার্য।' },
    { ap: 'AP-1208', status: 'authentic', generic: 'Propiconazole 25% EC', brand: 'টিল্ট সমমান', target: 'ধানের বাদামী দাগ ও মরিচের ফল পচা', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 15, note: 'অনুমোদিত মাত্রার বেশি ব্যবহার করবেন না।' },
    { ap: 'AP-1350', status: 'authentic', generic: 'Carbendazim 50% WP', brand: 'অটোস্টিন / নোইন সমমান', target: 'বীজ শোধন ও পাতার দাগ রোগ', whoClass: 'U (সবুজ — কম ঝুঁকিপূর্ণ)', phi: 10, note: 'বীজ শোধনের জন্য কার্যকর।' },
    { ap: 'AP-1412', status: 'authentic', generic: 'Mancozeb 80% WP', brand: 'ডাইথেন এম-৪৫ সমমান', target: 'আলু ও সবজির আগাম ধসা', whoClass: 'U (সবুজ — কম ঝুঁকিপূর্ণ)', phi: 7, note: 'প্রতিরোধমূলক স্পর্শক ছত্রাকনাশক।' },
    { ap: 'AP-1522', status: 'authentic', generic: 'Copper Oxychloride 50% WP', brand: 'ব্লাইটক্স সমমান', target: 'ব্যাকটেরিয়াল ব্লাইট ও ডাউনি মিলডিউ', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 14, note: 'তাম্রঘটিত ব্যাকটেরিয়া ও ছত্রাকনাশক।' },
    { ap: 'AP-1633', status: 'authentic', generic: 'Pymetrozine 50% WG', brand: 'প্লেনাম সমমান', target: 'ধানের বাদামী গাছফড়িং (কারেন্ট পোকা)', whoClass: 'III (নীল — সামান্য বিষাক্ত)', phi: 14, note: 'কারেন্ট পোকা দমনে DAE বিশেষভাবে অনুমোদিত।' },
    { ap: 'AP-1745', status: 'authentic', generic: 'Dinotefuran 20% SG', brand: 'সফট / ওসিন সমমান', target: 'কারেন্ট পোকা ও শোষক পোকা', whoClass: 'III (নীল — সামান্য বিষাক্ত)', phi: 10, note: 'গাছের গোড়ায় স্প্রে করলে ভালো ফল পাওয়া যায়।' },
    { ap: 'AP-1810', status: 'authentic', generic: 'Cartap Hydrochloride 50% SP', brand: 'সানটাপ / পাদান সমমান', target: 'ধানের মাজরা ও পামরী পোকা', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 14, note: 'ধানের জমিতে মাছ থাকলে সতর্কতা অবলম্বন করুন।' },
    { ap: 'AP-1925', status: 'authentic', generic: 'Fipronil 50% SC / 3% GR', brand: 'রিজেন্ট সমমান', target: 'মাজরা পোকা ও মাটিস্থ উইপোকা', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 21, note: 'ফসল সংগ্রহের ২১ দিন আগে প্রয়োগ বন্ধ করুন।' },
    { ap: 'AP-2119', status: 'authentic', generic: 'Abamectin 1.8% EC', brand: 'ভার্টিমেক সমমান', target: 'মরিচ ও সবজির লাল মাকড়', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 7, note: 'পাতার নিচে ভালোভাবে স্প্রে করুন।' },
    { ap: 'AP-2240', status: 'authentic', generic: 'Sulphur 80% WG', brand: 'থিওভিট / কুমুলাস সমমান', target: 'পাউডারি মিলডিউ ও মাকড় দমন', whoClass: 'U (সবুজ — কম ঝুঁকিপূর্ণ)', phi: 5, note: 'অতিরিক্ত রোদে স্প্রে করবেন না।' },
    { ap: 'AP-2355', status: 'authentic', generic: 'Pretilachlor 50% EC', brand: 'রিফিট সমমান', target: 'রোপা ধানের আগাছা দমন', whoClass: 'U (সবুজ — কম ঝুঁকিপূর্ণ)', phi: 30, note: 'চারা রোপণের ৩–৫ দিনের মধ্যে প্রয়োগযোগ্য।' },
    { ap: 'AP-2480', status: 'authentic', generic: 'Bensulfuron-methyl + Acetochlor', brand: 'সূর্য / ধান পরিষ্কারক আগাছানাশক', target: 'বোরো ও আমন ধানের আগাছা', whoClass: 'III (নীল — সামান্য বিষাক্ত)', phi: 30, note: 'জমিতে ২–৩ সেমি পানি থাকা অবস্থায় প্রয়োগ করুন।' },
    { ap: 'AP-2590', status: 'authentic', generic: 'Tebuconazole 25.9% EC', brand: 'ফলিকুর সমমান', target: 'ধান ও গমের ব্লাস্ট ও মরিচা রোগ', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 15, note: 'ফুল আসার পর স্প্রে করতে সাবধানতা অবলম্বন করুন।' },
    { ap: 'AP-2677', status: 'authentic', generic: 'Acetamiprid 20% SP', brand: 'তুন্দা / মস্পিলান সমমান', target: 'জাব পোকা ও থ্রিপস', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 7, note: 'সবজি ফসলে কার্যকর।' },
    { ap: 'AP-2785', status: 'authentic', generic: 'Lambda-cyhalothrin 2.5% EC', brand: 'ক্যারাটে সমমান', target: 'ফল ছিদ্রকারী ও পাতাখেকো পোকা', whoClass: 'II (হলুদ — মাঝারি বিষাক্ত)', phi: 10, note: 'মাছ ও মৌমাছির জন্য ক্ষতিকর, জলাশয় এড়িয়ে চলুন।' },
    { ap: 'AP-2899', status: 'authentic', generic: 'Azadirachtin 0.03% (Neem Oil)', brand: 'জৈব নিম বালাইনাশক', target: 'জাব পোকা, থ্রিপস ও সাদা মাছি', whoClass: 'U (সবুজ — জৈব ও নিরাপদ)', phi: 1, note: 'পরিবেশবান্ধব ও জৈব বালাইনাশক।' },
    { ap: 'AP-2950', status: 'authentic', generic: 'Trichoderma viride Bio-fungicide', brand: 'ট্রাইকোডার্মা জৈব ছত্রাকনাশক', target: 'গোড়া পচা ও ঢলে পড়া রোগ', whoClass: 'U (সবুজ — জৈব ও নিরাপদ)', phi: 0, note: 'মাটি শোধনে কার্যকর জৈব উপাদান।' },
    { ap: 'AP-3010', status: 'authentic', generic: 'Spinosad 45% SC', brand: 'ট্রেসার সমমান', target: 'ভুট্টার ফল আর্মিওয়ার্ম ও থ্রিপস', whoClass: 'U (সবুজ — কম ঝুঁকিপূর্ণ)', phi: 5, note: 'ভুট্টার ফল আর্মিওয়ার্ম দমনে কার্যকর।' },
    { ap: 'AP-9999', status: 'banned', generic: 'অননুমোদিত / নিষিদ্ধ মিশ্রণ (টেস্ট নম্বর)', brand: 'অবৈধ ও ভেজাল পণ্য', target: 'ব্যবহার সম্পূর্ণ নিষিদ্ধ', whoClass: 'Ia/Ib (লাল — অতি বিপজ্জনক)', phi: 99, note: 'এই নম্বরটি ভেজাল বা নিষিদ্ধ কীটনাশক হিসেবে চিহ্নিত।' },
    { ap: 'AP-0000', status: 'banned', generic: 'Diazinon / Carbofuran (নিষিদ্ধ/সীমিত)', brand: 'অবৈধ লেবেল', target: 'ধান ও সবজিতে নিষিদ্ধ', whoClass: 'Ib (লাল — বিপজ্জনক)', phi: 99, note: 'বাংলাদেশে জনস্বাস্থ্য ও পরিবেশের জন্য ঝুঁকিপূর্ণ।' }
  ];

  /* Economic Injury Level (EIL) / Economic Threshold Level (ETL) Rules */
  const EIL_RULES = {
    'বাদামী গাছফড়িং (কারেন্ট পোকা)': {
      thresholds: { 'চারা': 5, 'কুশি': 8, 'থোর/ফুল': 10 },
      unit: 'টি পূর্ণবয়স্ক/নিম্ফ (প্রতি গুছিতে)',
      belowAdvice: 'এখনই কীটনাশক দেওয়ার প্রয়োজন নেই! জমির পানি ২-৩ দিন সরিয়ে শুকান, বিলি করে সূর্যের আলো ঢোকান এবং আলোর ফাঁদ বসান। এতে আপনার খরচ বাঁচবে ও মাকড়সা/মিরিড বাগ উপকারী পোকা টিকে থাকবে।',
      aboveRemedy: 'অনুমোদিত মাত্রায় Pymetrozine 50% WG (প্রতি লিটার পানিতে ০.৬ গ্রাম) বা Dinotefuran 20% SG (০.৫ গ্রাম/লিটার) গাছের গোড়ার দিকে স্প্রে করুন।'
    },
    'মাজরা পোকা': {
      thresholds: { 'চারা': 2, 'কুশি': 2, 'থোর/ফুল': 1 },
      unit: 'টি মরা ডিগ / ডিমের গাদা (প্রতি গুছিতে বা বর্গমিটারে)',
      belowAdvice: 'আক্রমণ অর্থনৈতিক ক্ষতির সীমার নিচে। প্রতি বিঘায় ১০টি পাখি বসার খুঁটি (পারচিং) পুঁতে দিন এবং ডিমের গাদা হাত দিয়ে সংগ্রহ করে নষ্ট করুন।',
      aboveRemedy: 'Chlorantraniliprole 18.5% SC (প্রতি লিটার পানিতে ০.৪ মিলি) বা Cartap Hydrochloride 50% SP (২ গ্রাম/লিটার) স্প্রে করুন।'
    },
    'পামরী পোকা': {
      thresholds: { 'চারা': 3, 'কুশি': 4, 'থোর/ফুল': 5 },
      unit: 'টি পোকা (প্রতি গুছিতে)',
      belowAdvice: 'কীটনাশক ছাড়াই হাতজাল (Sweep Net) চালিয়ে পোকা ধরে নষ্ট করুন এবং আক্রান্ত পাতার আগা কেটে দিন।',
      aboveRemedy: 'Cartap Hydrochloride 50% SP (প্রতি লিটার পানিতে ২ গ্রাম) অথবা Fipronil 50% SC (১ মিলি/লিটার) স্প্রে করুন।'
    },
    'জাব পোকা': {
      thresholds: { 'চারা': 10, 'কুশি': 15, 'থোর/ফুল': 20 },
      unit: 'টি পোকা (প্রতি কচি ডগা বা গুছিতে)',
      belowAdvice: 'লেডি বার্ড বিটল (উপকারী পোকা) জাব পোকা খেয়ে ফেলবে। চাইলে সাবান-পানি বা নিম তেল (৫ মিলি/লিটার) স্প্রে করতে পারেন।',
      aboveRemedy: 'Imidacloprid 20% SL (প্রতি লিটার পানিতে ০.৫ মিলি) বা Acetamiprid 20% SP (০.৫ গ্রাম/লিটার) স্প্রে করুন।'
    }
  };

  /* Planting Calendar & Real BRRI/BARI Varieties */
  const PLANT_TIPS = {
    'বোরো ধান': {
      best: '১৫ নভেম্বর – ১৫ ডিসেম্বর (বীজতলা); জানুয়ারি (চারা রোপণ)',
      varieties: 'ব্রি ধান৮৯, ব্রি ধান৯২, ব্রি ধান১০২ (উচ্চফলনশীল); হাওর এলাকার জন্য আগাম ব্রি ধান২৮/ব্রি ধান৮৮/বঙ্গবন্ধু ধান১০০',
      note: 'শৈত্যপ্রবাহে বীজতলা রাতে পলিথিন দিয়ে ঢেকে রাখুন এবং সকালে খুলে দিন।'
    },
    'আমন ধান': {
      best: '১৫ জুন – ১৫ জুলাই (বীজতলা); জুলাই–আগস্ট (রোপণ)',
      varieties: 'ব্রি ধান৮৭, ব্রি ধান৯৫, ব্রি ধান৭৫ (আগাম), বিনাধান-১৭',
      note: 'জলমগ্ন নিচু জমির জন্য ব্রি ধান৫১ ও ব্রি ধান৫২ উপযোগী।'
    },
    'আলু': {
      best: 'অক্টোবর – নভেম্বর (রবি মৌসুম)',
      varieties: 'বারি আলু-২৫ (অ্যাস্টেরিক্স), বারি আলু-৭ (ডায়মন্ড), বারি আলু-২৯ (কারেজ)',
      note: 'পানি জমে না এমন দোআঁশ/বেলে-দোআঁশ জমি নির্বাচন করুন ও বীজ আলু শোধন করে লাগান।'
    },
    'টমেটো': {
      best: 'সেপ্টেম্বর – অক্টোবর (শীতকালীন); মে–জুন (গ্রীষ্মকালীন বারি-৪/৮)',
      varieties: 'বারি টমেটো-১৪, বারি টমেটো-১৫, বারি হাইব্রিড টমেটো-৪ ও ৮',
      note: 'ভাইরাসমুক্ত চারা নেট হাউসে তৈরি করুন এবং খুঁটি বা মাচা দিন।'
    },
    'ভুট্টা': {
      best: 'নভেম্বর – ডিসেম্বর (রবি); ফেব্রুয়ারি – মার্চ (খরিপ-১)',
      varieties: 'বারি হাইব্রিড ভুট্টা-৯, বারি হাইব্রিড ভুট্টা-১৬, বারি মিষ্টি ভুট্টা-১',
      note: 'বীজ গজানোর ২০-২৫ দিন পর এবং মোচা আসার আগে সেচ দেওয়া জরুরি।'
    },
    'মরিচ': {
      best: 'সেপ্টেম্বর – অক্টোবর (রবি); মার্চ – এপ্রিল (খরিপ)',
      varieties: 'বারি মরিচ-২, বারি মরিচ-৩, বগুড়ার স্থানীয় ঝাল মরিচ',
      note: 'গোড়ায় পানি জমে থাকলে ঢলে পড়া রোগ হয়—উঁচু বেড তৈরি করুন।'
    },
    'পেঁয়াজ': {
      best: 'নভেম্বর – ডিসেম্বর (চারা রোপণ)',
      varieties: 'বারি পেঁয়াজ-১ (তাহেরপুরী), বারি পেঁয়াজ-৪, বারি পেঁয়াজ-৬',
      note: 'বেলে-দোআঁশ মাটি ও পটাশ/সালফার সার ভালো ফলন দেয়।'
    }
  };

  /* 3-Season Crop Rotation & Soil Recovery Plans */
  const CROP_ROTATION_PLANS = {
    'বোরো ধান': {
      seasons: [
        { season: 'খরিপ-১ (এপ্রিল–জুলাই)', crop: 'ধৈঞ্চা (সবুজ সার) বা পাট / মুগ ডাল (বারি মুগ-৬)', benefit: 'বোরোর পর ধৈঞ্চা চাষ করে ৪৫ দিন বয়সে মাটিতে মিশিয়ে দিলে পরবর্তী ধানে ২৫–৩০% ইউরিয়া সার সাশ্রয় হয় এবং জৈব পদার্থ বাড়ে।' },
        { season: 'খরিপ-২ / আমন (আগস্ট–নভেম্বর)', crop: 'রোপা আমন (ব্রি ধান৭৫ বা বিনাধান-১৭)', benefit: 'স্বল্পমেয়াদি আমন ধান দ্রুত কাটা যায়, ফলে মাটিতে রস থাকতে থাকতেই শীতের ফসল লাগানো যায়।' },
        { season: 'রবি (নভেম্বর–এপ্রিল)', crop: 'সরিষা (বারি সরিষা-১৪) + বোরো ধান বা সূর্যমুখী', benefit: 'একটানা ধান চাষ ভাঙলে ব্লাস্ট ও খোলপোড়া ছত্রাকের জীবাণু চক্র ভেঙে যায়।' }
      ]
    },
    'আমন ধান': {
      seasons: [
        { season: 'রবি (নভেম্বর–ফেব্রুয়ারি)', crop: 'মসুর ডাল (বারি মসুর-৮) বা সরিষা / আলু', benefit: 'ডাল জাতীয় ফসলের শিকড়ের রাইজোবিয়াম ব্যাকটেরিয়া বাতাস থেকে নাইট্রোজেন ধরে মাটিকে উর্বর করে।' },
        { season: 'খরিপ-১ (মার্চ–জুন)', crop: 'মুগ ডাল (বারি মুগ-৬) বা ভুট্টা', benefit: 'মাটির উপরের স্তরের পুষ্টি ভারসাম্য বজায় রাখে ও পোকামাকড়ের আবাস ধ্বংস করে।' },
        { season: 'খরিপ-২ (জুলাই–নভেম্বর)', crop: 'উন্নত জাতের আমন ধান (ব্রি ধান৮৭)', benefit: 'পূর্ববর্তী ডাল ফসলের কারণে আমন ধানে ২৫–৩০% কম ইউরিয়া লাগে।' }
      ]
    },
    'আলু': {
      seasons: [
        { season: 'খরিপ-১ (মার্চ–জুন)', crop: 'পাট বা ভুট্টা বা মাসকালাই / মুগ ডাল', benefit: 'আলুর নাবী ধসা ও ঢলে পড়া রোগের জীবাণু (সোলানেসি গোত্রের রোগ) মাটি থেকে দূর করতে ভিন্ন গোত্রের ফসল অত্যন্ত জরুরি।' },
        { season: 'খরিপ-২ (জুলাই–অক্টোবর)', crop: 'আগাম আমন ধান (ব্রি ধান৭৫)', benefit: 'প্লাবিত ধানক্ষেত মাটির ক্ষতিকর নেমাটোড ও ছত্রাকের স্পোর ধ্বংস করে।' },
        { season: 'রবি (নভেম্বর–ফেব্রুয়ারি)', crop: 'সরিষা বা ভুট্টা (আলুর বদলে ১ মৌসুম বিরতি)', benefit: 'পরপর ২ বছর একই জমিতে আলু বা টমেটো না করলে ফলন ২০% পর্যন্ত বাড়ে।' }
      ]
    },
    'টমেটো': {
      seasons: [
        { season: 'খরিপ-১ (মার্চ–জুন)', crop: 'ঢেঁড়স বা পাট বা ধৈঞ্চা', benefit: 'টমেটোর ব্যাকটেরিয়াল উইল্ট (ঢলে পড়া) ও শিকড়ের গিঁট কৃমি (Nematode) দমন করে।' },
        { season: 'খরিপ-২ (জুলাই–অক্টোবর)', crop: 'রোপা আমন ধান', benefit: 'জমিতে পানি জমে থাকলে টমেটোর মাটিবাহিত রোগজীবাণু নষ্ট হয়।' },
        { season: 'রবি (নভেম্বর–ফেব্রুয়ারি)', crop: 'বাঁধাকপি / ফুলকপি / সরিষা বা ডাল', benefit: 'নাইট্রোজেন ও ফসফরাসের ভারসাম্য ফিরিয়ে আনে এবং পরবর্তী টমেটো মৌসুমে সার সাশ্রয় করে।' }
      ]
    }
  };

  /* Daily Wholesale Rate Ticker (দৈনিক পাইকারি বাজারদর — আড়ত দর) */
  const WHOLESALE_RATES = [
    { crop: 'বোরো ধান (মিনিকেট/২৮)', district: 'সিলেট', market: 'সিলেট (সোবহানীঘাট)', price: '৳ ১,৩২০ / মণ', trend: 'up', trendLabel: '↑ বাড়তি' },
    { crop: 'আলু (ডায়মন্ড)', district: 'বগুড়া', market: 'বগুড়া (মহাস্থানগড়)', price: '৳ ৩৪ / কেজি', trend: 'flat', trendLabel: '— স্থির' },
    { crop: 'দেশি পেঁয়াজ', district: 'ঢাকা', market: 'ঢাকা (কারওয়ান বাজার)', price: '৳ ৬২ / কেজি', trend: 'down', trendLabel: '↓ কমতি' },
    { crop: 'কাঁচা মরিচ', district: 'বগুড়া', market: 'বগুড়া', price: '৳ ৭৫ / কেজি', trend: 'up', trendLabel: '↑ বাড়তি' },
    { crop: 'দেশি টমেটো', district: 'সিলেট', market: 'সিলেট (সোবহানীঘাট)', price: '৳ ৪২ / কেজি', trend: 'flat', trendLabel: '— স্থির' },
    { crop: 'শুকনো ভুট্টা', district: 'রংপুর', market: 'রংপুর', price: '৳ ২৯ / কেজি', trend: 'up', trendLabel: '↑ বাড়তি' },
    { crop: 'আমন ধান (স্বর্ণা)', district: 'রাজশাহী', market: 'রাজশাহী', price: '৳ ১,২৮০ / মণ', trend: 'flat', trendLabel: '— স্থির' },
    { crop: 'বেগুন (লম্বা)', district: 'ঢাকা', market: 'ঢাকা (কারওয়ান বাজার)', price: '৳ ৪৮ / কেজি', trend: 'down', trendLabel: '↓ কমতি' }
  ];

  /* Trusted National & Official Agri Portals */
  const OFFICIAL_PORTALS = [
    { name: 'প্রথম আলো কৃষি', url: 'https://www.prothomalo.com/topic/%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF', icon: 'fa-newspaper' },
    { name: 'কালের কণ্ঠ', url: 'https://www.kalerkantho.com/', icon: 'fa-newspaper' },
    { name: 'কৃষি তথ্য সার্ভিস (AIS)', url: 'https://ais.gov.bd/', icon: 'fa-book-open' },
    { name: 'কৃষি সম্প্রসারণ (DAE)', url: 'https://dae.gov.bd/', icon: 'fa-building-columns' },
    { name: 'বাজারদর (DAM)', url: 'https://dam.gov.bd/', icon: 'fa-chart-line' }
  ];

  /* Verified Offline DAE Office Directory */
  const VERIFIED_DAE_OFFICES = [
    {
      name: 'উপজেলা কৃষি অফিস, সিলেট সদর',
      district: 'সিলেট',
      phone: '02-996642693',
      email: 'uaosadarsylhet.dae@gmail.com',
      address: 'সিলেট সদর, সিলেট'
    },
    {
      name: 'উপপরিচালকের কার্যালয়, কৃষি সম্প্রসারণ অধিদপ্তর, সিলেট',
      district: 'সিলেট',
      phone: '02-997700530',
      email: 'ddaesylhet@gmail.com',
      address: 'খামারবাড়ি, সিলেট'
    },
    {
      name: 'অতিরিক্ত পরিচালকের কার্যালয়, সিলেট অঞ্চল',
      district: 'সিলেট',
      phone: '02-996636168',
      email: 'adsylhet@dae.gov.bd',
      address: 'সিলেট বিভাগ'
    },
    {
      name: 'উপপরিচালকের কার্যালয়, কৃষি সম্প্রসারণ অধিদপ্তর, বগুড়া',
      district: 'বগুড়া',
      phone: '02-588813373',
      email: 'dddaebogra@gmail.com',
      address: 'খামারবাড়ি, বনানী, বগুড়া'
    },
    {
      name: 'কৃষি সম্প্রসারণ অধিদপ্তর (প্রধান কার্যালয়, ঢাকা)',
      district: 'ঢাকা',
      phone: '02-55028384',
      email: 'dg@dae.gov.bd',
      address: 'খামারবাড়ি, ফার্মগেট, ঢাকা'
    }
  ];

  /* Real Verified Helplines */
  const HELPLINES = [
    { number: '16123', bnNum: '১৬১২৩', title: 'কৃষি কল সেন্টার (AIS)', desc: 'প্রতিদিন সকাল ৮টা–রাত ৮টা (শুক্র, শনি ও সরকারি ছুটি ব্যতীত) — ফসল, মৎস্য, প্রাণিসম্পদ ও আবহাওয়া পরামর্শ', emergency: false, icon: 'fa-headset' },
    { number: '3331', bnNum: '৩৩৩১', title: 'কৃষক বন্ধু ফোন সেবা (DAE)', desc: 'কৃষি সম্প্রসারণ অধিদপ্তরের সরাসরি মাঠপর্যায়ের পরামর্শ সেবা', emergency: false, icon: 'fa-seedling' },
    { number: '1090', bnNum: '১০৯০', title: 'দুর্যোগ ব্যবস্থাপনা হেল্পলাইন (DDM)', desc: '২৪ ঘণ্টা আবহাওয়া, বন্যা ও ঘূর্ণিঝড়ের আগাম সতর্কবার্তা', emergency: false, icon: 'fa-cloud-showers-heavy' },
    { number: '999', bnNum: '৯৯৯', title: 'জাতীয় জরুরি সেবা', desc: '২৪ ঘণ্টা জরুরি পুলিশ, অ্যাম্বুলেন্স ও উদ্ধার সহায়তা', emergency: true, icon: 'fa-phone' },
    { number: '16163', bnNum: '১৬১৬৩', title: 'ফায়ার সার্ভিস ও সিভিল ডিফেন্স', desc: 'অগ্নিকাণ্ড ও দুর্যোগ উদ্ধার জরুরি সেবা', emergency: true, icon: 'fa-fire-extinguisher' },
    { number: '16263', bnNum: '১৬২৬৩', title: 'স্বাস্থ্য বাতায়ন', desc: '২৪ ঘণ্টা সরকারি চিকিৎসক ও বিষক্রিয়া জরুরি স্বাস্থ্য পরামর্শ', emergency: false, icon: 'fa-briefcase-medical' }
  ];

  /* Real Verified Fallback Agriculture News (Used Only When 100% Offline) */
  const REAL_NEWS_FALLBACK = [
    {
      title: '২০২৬–২৭ অর্থবছরে কৃষি ও পল্লী ঋণ নীতিমালায় ৬০,০০০ কোটি টাকার লক্ষ্যমাত্রা',
      source: 'সরকারি কৃষি পোর্টাল',
      kind: 'govt',
      category: 'কৃষি ঋণ',
      date: 'আজ',
      url: 'https://www.bb.org.bd/',
      isFallbackItem: true,
      fallbackParagraphs: [
        'বাংলাদেশ ব্যাংকের ২০২৬–২৭ অর্থবছরের কৃষি ও পল্লী ঋণ নীতিমালা অনুযায়ী ক্ষুদ্র ও প্রান্তিক কৃষকদের জন্য ৬০,০০০ কোটি টাকার ঋণ বিতরণের লক্ষ্যমাত্রা নির্ধারণ করা হয়েছে।',
        'ডাল, তেলবীজ, মসলা ও ভুট্টা চাষে মাত্র ৪ শতাংশ রেয়াতি সরল সুদে এবং ধান-সবজি চাষে ৭ থেকে ৮ শতাংশ সুদে তফসিলি ব্যাংকগুলো ঋণ বিতরণ করছে।',
        'আড়াই লাখ টাকা পর্যন্ত স্বল্পমেয়াদি ফসল ঋণে কোনো সিআইবি (CIB) রিপোর্ট বা প্রসেসিং ফি লাগে না। যেকোনো অনিয়মে ১৬২৩৬ নম্বরে অভিযোগ করা যাবে।'
      ]
    },
    {
      title: 'হাওর ও নিচু এলাকায় ৮০ শতাংশ পাকা বোরো ধান দ্রুত কাটার পরামর্শ',
      source: 'কৃষি সম্প্রসারণ (DAE)',
      kind: 'govt',
      category: 'মাঠ সতর্কতা',
      date: 'আজ',
      url: 'https://dae.gov.bd/',
      isFallbackItem: true,
      fallbackParagraphs: [
        'আগাম পাহাড়ি ঢল ও ভারী বৃষ্টির ঝুঁকি এড়াতে হাওর ও নিচু অঞ্চলের কৃষকদের ধানের শীষ ৮০ শতাংশ পেকে যাওয়া মাত্রই দ্রুত কেটে ফেলার পরামর্শ দিয়েছে কৃষি সম্প্রসারণ অধিদপ্তর (DAE)।',
        'সময়মতো ধান সংগ্রহের জন্য উপজেলা কৃষি অফিসের মাধ্যমে ৫০ থেকে ৭০ শতাংশ সরকারি ভর্তুকিতে কম্বাইন হারভেস্টার ও রিপার যন্ত্রের সহায়তা পাওয়া যাচ্ছে।',
        'ধান কাটার আগে AgriCare-এর "বন্যা ও দুর্যোগ" পাতায় আগামী ৩ দিনের বৃষ্টি ও নদীর প্রবাহ দেখে প্রস্তুতি নেওয়ার অনুরোধ করা হয়েছে।'
      ]
    },
    {
      title: 'সমন্বিত বালাই ব্যবস্থাপনায় কীটনাশকের খরচ কমেছে ও ফসলের ফলন বেড়েছে',
      source: 'প্রথম আলো',
      kind: 'media',
      category: 'চাষাবাদ',
      date: 'গতকাল',
      url: 'https://www.prothomalo.com/bangladesh',
      isFallbackItem: true,
      fallbackParagraphs: [
        'দেশের বিভিন্ন জেলায় সমন্বিত বালাই ব্যবস্থাপনা (IPM) ও আলোর ফাঁদ, ফেরোমন ফাঁদ এবং পারচিং পদ্ধতি অনুসরণ করায় অপ্রয়োজনীয় কীটনাশকের খরচ উল্লেখযোগ্য হারে কমেছে।',
        'মাঠপর্যায়ের কৃষকেরা জানিয়েছেন, অর্থনৈতিক ক্ষতির সীমা (EIL) না পেরোনো পর্যন্ত রাসায়নিক স্প্রে না করায় জমিতে উপকারী মাকড়সা ও পরভোজী পোকার সংখ্যা বেড়েছে।',
        'একই সঙ্গে ফসল চক্র ও সবুজ সার (ধৈঞ্চা) ব্যবহারে পরবর্তী মৌসুমের ধানে ইউরিয়া সারের চাহিদা ২৫ থেকে ৩০ শতাংশ পর্যন্ত সাশ্রয় হচ্ছে।'
      ]
    },
    {
      title: 'ফসলভিত্তিক কৃষি আবহাওয়া পরামর্শ ও বালাই পূর্বাভাস বুলেটিন',
      source: 'সরকারি কৃষি পোর্টাল',
      kind: 'govt',
      category: 'আবহাওয়া',
      date: 'সাম্প্রতিক',
      url: 'https://bamis.gov.bd/',
      isFallbackItem: true,
      fallbackParagraphs: [
        'আবহাওয়ার পরিবর্তন, ঘন কুয়াশা ও বৃষ্টির পূর্বাভাস বিবেচনায় আলু খেতে নাবী ধসা (মড়ক) এবং বোরো ধানে ব্লাস্ট রোগ প্রতিরোধে আগাম সতর্কতা জারি করেছে BAMIS পোর্টাল।',
        'বৃষ্টির পূর্বাভাস থাকলে জমিতে কোনো বালাইনাশক স্প্রে না করে পানি নিষ্কাশনের নালা পরিষ্কার রাখার পরামর্শ দেওয়া হয়েছে।',
        'যেকোনো জরুরি মাঠ পরামর্শের জন্য প্রতিদিন সকাল ৮টা থেকে রাত ৮টা পর্যন্ত কৃষি কল সেন্টার ১৬১২৩ নম্বরে যোগাযোগ করা যাবে।'
      ]
    }
  ];

  /* Verified Bangladesh Bank FY 2026-27 Loan Schemes */
  const LOAN_SCHEMES = [
    {
      id: 'loan-4pct',
      title: '৪% রেয়াতি কৃষি ঋণ (আমদানি বিকল্প ফসল)',
      rate: '৪% সরল সুদ',
      crops: 'ডাল, তেলবীজ (সরিষা, তিল, সূর্যমুখী), মসলা (পেঁয়াজ, রসুন, আদা, মরিচ, হলুদ) ও ভুট্টা।',
      banks: 'সোনালী, জনতা, অগ্রণী, রূপালী, বাংলাদেশ কৃষি ব্যাংক (BKB) ও রাকাব (RAKUB)।',
      warning: 'সতর্কতা: নির্ধারিত মেয়াদ উত্তীর্ণ হলে ৪% রেয়াতি সুবিধা বাতিল হয়ে সাধারণ সুদ ও সর্বোচ্চ ১.৫% দণ্ডসুদ প্রযোজ্য হতে পারে।',
      speakText: 'ডাল, সরিষা, পেঁয়াজ, মসলা ও ভুট্টা চাষে সরকারি ভর্তুকিতে মাত্র ৪ শতাংশ সরল সুদে কৃষি ঋণ পাওয়া যায়। তবে মেয়াদের মধ্যে ঋণ শোধ না করলে ৪ শতাংশ সুবিধা বাতিল হতে পারে।'
    },
    {
      id: 'loan-7-8pct',
      title: '৭%–৮% কৃষি পুনঃঅর্থায়ন ও সাধারণ ফসল ঋণ',
      rate: '৭%–৮% সরল সুদ',
      crops: 'বোরো ও আমন ধান, গম, আলু, সবজি, ফল ও মৎস্য-পোল্ট্রি কৃষি খাত।',
      banks: 'বাংলাদেশ ব্যাংকের ১০,০০০ কোটি টাকার পুনঃঅর্থায়ন তহবিলে সর্বোচ্চ ৮% এবং রাজশাহী ও রংপুর বিভাগের ১৬ জেলায় ৩,০০০ কোটি টাকার বিশেষ তহবিলে সর্বোচ্চ ৭% সুদ।',
      warning: 'সকল তফসিলি ব্যাংকের মাধ্যমে ঋণ বিতরণ বাধ্যতামূলক।',
      speakText: 'ধান, আলু ও সবজি চাষে বাংলাদেশ ব্যাংকের দশ হাজার কোটি টাকার তহবিলে সর্বোচ্চ ৮ শতাংশ এবং রাজশাহী ও রংপুর বিভাগে সর্বোচ্চ ৭ শতাংশ সুদে ঋণ দেওয়া হয়।'
    },
    {
      id: 'loan-revolving',
      title: '৩ বছরের ঘূর্ণায়মান (Revolving) ফসল ঋণ',
      rate: 'নবায়নযোগ্য ঋণ',
      crops: 'বছরের পর বছর নিয়মিত বোরো, আমন ও রবি মৌসুমি ফসল।',
      banks: 'সব সরকারি ও বেসরকারি কৃষি শাখা।',
      warning: 'একবার ফসল ঋণ সময়মতো শোধ করলে নতুন কাগজপত্র ও ঝামেলা ছাড়াই টানা ৩ বছর প্রতি মৌসুমে ঋণ নবায়ন সুবিধা পাওয়া যায়।',
      speakText: 'সময়মতো ঋণ পরিশোধ করলে নতুন কাগজপত্র ছাড়াই টানা তিন বছর প্রতি মৌসুমে ঘূর্ণায়মান ফসল ঋণ নবায়ন করা যায়।'
    },
    {
      id: 'loan-machinery',
      title: 'কৃষি যন্ত্রপাতি ও সেচ ঋণ',
      rate: '৭০%–৮০% পর্যন্ত ঋণ',
      crops: 'পাওয়ার টিলার, কম্বাইন হারভেস্টার, রিপার ও সোলার সেচ পাম্প ক্রয়।',
      banks: 'বাংলাদেশ কৃষি ব্যাংক (BKB), রাকাব ও তফসিলি ব্যাংকসমূহ।',
      warning: 'যন্ত্রের মূল্যের ৭০% থেকে ৮০% পর্যন্ত ব্যাংক ঋণ পাওয়া যায়।',
      speakText: 'পাওয়ার টিলার, হারভেস্টার ও সোলার পাম্প কিনতে যন্ত্রের দামের সত্তর থেকে আশি শতাংশ পর্যন্ত ব্যাংক ঋণ পাওয়া যায়।'
    },
    {
      id: 'loan-hill-coastal',
      title: 'পাহাড়ি ও উপকূলীয় বিশেষ কৃষি ঋণ',
      rate: '৫% বিশেষ সুদ',
      crops: 'পার্বত্য ও উপকূলীয় অঞ্চলের ফল, মশলা, লবণ-সহিষ্ণু ধান ও ফসল।',
      banks: 'বাংলাদেশ কৃষি ব্যাংক (BKB)-এর পার্বত্য ও উপকূলীয় শাখা।',
      warning: 'তিন পার্বত্য জেলায় ৫% সুদে বিশেষ কৃষি ঋণ সুবিধা রয়েছে।',
      speakText: 'পার্বত্য জেলাগুলোতে বাংলাদেশ কৃষি ব্যাংকের মাধ্যমে মাত্র ৫ শতাংশ সুদে বিশেষ কৃষি ঋণ পাওয়া যায়।'
    }
  ];

  /* 6-Step Visual Loan Application Timeline */
  const LOAN_STEPS = [
    { step: '১', title: '১০ টাকার কৃষক ব্যাংক হিসাব খোলা', detail: 'এনআইডি (NID) ও কৃষি উপকরণ কার্ড নিয়ে নিকটস্থ কৃষি ব্যাংক (BKB), রাকাব (RAKUB), সোনালী, জনতা, অগ্রণী বা রূপালী ব্যাংকের শাখায় মাত্র ১০ টাকায় কৃষক হিসাব খুলুন।' },
    { step: '২', title: 'ইউনিয়নভিত্তিক লিড ব্যাংক ও স্কিম যাচাই', detail: 'আপনার ইউনিয়নের দায়িত্বপ্রাপ্ত ব্যাংক শাখায় গিয়ে ফসল অনুযায়ী ৪% রেয়াতি নাকি ৭%–৮% পুনঃঅর্থায়ন স্কিমে ঋণ নেবেন তা জেনে নিন।' },
    { step: '৩', title: 'বিনামূল্যে আবেদন ফরম ও কাগজপত্র জমা', detail: 'ব্যাংক থেকে বিনামূল্যে ফরম নিয়ে পূরণ করুন—কোনো দালাল বা ফড়িয়াকে টাকা দেবেন না।' },
    { step: '৪', title: 'মাঠ যাচাই (CIB ও জামানত নিয়ম)', detail: 'উপসহকারী কৃষি কর্মকর্তা (SAAO) বা ব্যাংক কর্মকর্তা জমি যাচাই করবেন। ৳২.৫০ লাখ পর্যন্ত স্বল্পমেয়াদি ফসল ঋণে কোনো CIB রিপোর্ট লাগে না এবং ৫ একর পর্যন্ত শুধু ফসল দায়বদ্ধতার বিপরীতে (জামানত ছাড়া) ঋণ মেলে। বর্গাচাষীরাও ইউনিয়ন পরিষদের প্রত্যয়ন ও বর্গা চুক্তি দিয়ে ঋণ পাবেন।' },
    { step: '৫', title: 'মঞ্জুরিপত্র (Sanction Letter) বুঝে নেওয়া', detail: 'ঋণ অনুমোদনের কাগজে সুদের হার, কিস্তির সময় ও মেয়াদ স্পষ্ট লেখা আছে কিনা দেখে নিন।' },
    { step: '৬', title: 'সরাসরি ব্যাংক অ্যাকাউন্টে টাকা গ্রহণ ও পরিশোধ', detail: 'দালালি এড়িয়ে সরাসরি নিজের ১০ টাকার অ্যাকাউন্টে টাকা বুঝে নিন এবং ফসল কাটার পর পরিশোধ করুন।' }
  ];

  /* Tab 2: Farmers' Welfare, Subsidies & Insurance Guides */
  const WELFARE_GUIDES = [
    {
      icon: 'fa-id-card',
      title: 'কৃষি উপকরণ সহায়তা কার্ড (Krishi Card)',
      points: [
        'সুবিধা: সরকারি সার-বীজ ভর্তুকি, ১০ টাকার ব্যাংক হিসাব, ন্যায্যমূল্যে সরকারি গুদামে ধান বিক্রি ও কৃষি ঋণে অগ্রাধিকার।',
        'কীভাবে পাবেন: আপনার ইউনিয়নের উপসহকারী কৃষি কর্মকর্তা (SAAO) অথবা উপজেলা কৃষি অফিসে জাতীয় পরিচয়পত্র (NID) ও জমির তথ্য নিয়ে আবেদন করুন।'
      ]
    },
    {
      icon: 'fa-seedling',
      title: 'সরকারি প্রণোদনা ও পুনর্বাসন কর্মসূচি',
      points: [
        'প্রতি বোরো, আউশ, আমন ও রবি মৌসুমে ক্ষুদ্র ও প্রান্তিক কৃষকদের বিনামূল্যে উফশী/হাইব্রিড বীজ ও রাসায়নিক সার দেওয়া হয়।',
        'মৌসুম শুরুর আগে ইউনিয়ন কৃষি পুনর্বাসন কমিটিতে নিজের নাম তালিকাভুক্ত আছে কিনা যাচাই করুন।'
      ]
    },
    {
      icon: 'fa-tractor',
      title: '৫০%–৭০% ভর্তুকিতে কৃষি যন্ত্রপাতি',
      points: [
        'হাওর ও উপকূলীয় অঞ্চলে ৭০% এবং অন্যান্য এলাকায় ৫০% সরকারি ভর্তুকিতে কম্বাইন হারভেস্টার, রিপার ও রাইস ট্রান্সপ্ল্যান্টার পাওয়া যায়।',
        'উপজেলা কৃষি অফিসের যান্ত্রিকীকরণ প্রকল্পের অধীনে নির্ধারিত ফরমে আবেদন করতে হয়।'
      ]
    },
    {
      icon: 'fa-warehouse',
      title: 'সরকারি গুদামে সরাসরি ধান-চাল বিক্রি (কৃষকের অ্যাপ)',
      points: [
        'খাদ্য অধিদপ্তরের "কৃষকের অ্যাপ" ও কৃষি কার্ডের মাধ্যমে মধ্যস্বত্বভোগী ছাড়াই সরকারি নির্ধারিত ন্যায্যমূল্যে ধান বিক্রি করা যায়।',
        'বিক্রির টাকা সরাসরি আপনার ১০ টাকার ব্যাংক হিসাবে জমা হয়।'
      ]
    },
    {
      icon: 'fa-umbrella',
      title: 'ফসল ও আবহাওয়া-ভিত্তিক বীমা (Weather-Index Insurance)',
      points: [
        'অতিবৃষ্টি, বন্যা, খরা বা ঘূর্ণিঝড়ে ফসল ক্ষতিগ্রস্ত হলে সাধারণ বীমা কর্পোরেশন ও পার্টনার ব্যাংক/এনজিও-র আবহাওয়া-সূচক বীমায় ক্ষতিপূরণ মেলে।',
        'ক্ষতির প্রমাণ হিসেবে AgriCare-এ ফসলের তারিখযুক্ত ছবি সংরক্ষণ করুন এবং ৪৮ ঘণ্টার মধ্যে কৃষি অফিসকে জানান।'
      ]
    }
  ];

  const LOAN_DOCS = [
    { id: 'doc_nid', label: 'জাতীয় পরিচয়পত্র (NID)-এর ফটোকপি' },
    { id: 'doc_photo', label: 'আবেদনকারীর ২ কপি পাসপোর্ট সাইজের সত্যায়িত ছবি' },
    { id: 'doc_card', label: 'কৃষি উপকরণ সহায়তা কার্ড অথবা উপসহকারী কৃষি কর্মকর্তার প্রত্যয়নপত্র' },
    { id: 'doc_land', label: 'জমির খতিয়ান/পর্চা অথবা বর্গাচাষির চুক্তিপত্র ও ইউনিয়ন পরিষদের প্রত্যয়ন' },
    { id: 'doc_bank', label: '১০ টাকার কৃষক ব্যাংক হিসাব নম্বর' },
    { id: 'doc_nominee', label: 'নমিনির জাতীয় পরিচয়পত্র ও ১ কপি ছবি' }
  ];

  /* All 8 Divisions & 64 Districts of Bangladesh */
  const BD_DIVISIONS_DISTRICTS = {
    'সিলেট': ['সিলেট', 'সুনামগঞ্জ', 'মৌলভীবাজার', 'হবিগঞ্জ'],
    'ঢাকা': ['ঢাকা', 'গাজীপুর', 'নারায়ণগঞ্জ', 'নরসিংদী', 'মুন্সিগঞ্জ', 'মানিকগঞ্জ', 'টাঙ্গাইল', 'কিশোরগঞ্জ', 'ফরিদপুর', 'গোপালগঞ্জ', 'মাদারীপুর', 'রাজবাড়ী', 'শরীয়তপুর'],
    'চট্টগ্রাম': ['চট্টগ্রাম', 'কক্সবাজার', 'কুমিল্লা', 'ব্রাহ্মণবাড়িয়া', 'চাঁদপুর', 'নোয়াখালী', 'লক্ষ্মীপুর', 'ফেনী', 'রাঙ্গামাটি', 'খাগড়াছড়ি', 'বান্দরবান'],
    'রাজশাহী': ['রাজশাহী', 'বগুড়া', 'নাটোর', 'নওগাঁ', 'চাঁপাইনবাবগঞ্জ', 'পাবনা', 'সিরাজগঞ্জ', 'জয়পুরহাট'],
    'খুলনা': ['খুলনা', 'যশোর', 'সাতক্ষীরা', 'বাগেরহাট', 'কুষ্টিয়া', 'চুয়াডাঙ্গা', 'মেহেরপুর', 'ঝিনাইদহ', 'মাগুরা', 'নড়াইল'],
    'বরিশাল': ['বরিশাল', 'পটুয়াখালী', 'ভোলা', 'পিরোজপুর', 'বরগুনা', 'ঝালকাঠি'],
    'রংপুর': ['রংপুর', 'দিনাজপুর', 'কুড়িগ্রাম', 'গাইবান্ধা', 'নীলফামারী', 'লালমনিরহাট', 'পঞ্চগড়', 'ঠাকুরগাঁও'],
    'ময়মনসিংহ': ['ময়মনসিংহ', 'জামালপুর', 'নেত্রকোণা', 'শেরপুর']
  };

  /* Comprehensive DAM Commodity Reference Dataset (used as offline/district fallback) */
  const DAM_REFERENCE_PRICES = [
    { id: 'aman-fine', nameBn: 'আমন চাল (চিকন)', category: 'চাল ও ধান', unit: 'কেজি', wMin: 64, wMax: 70, rMin: 72, rMax: 78, trend: 'flat', change: '০.০০%' },
    { id: 'aman-med', nameBn: 'আমন চাল (মাঝারি)', category: 'চাল ও ধান', unit: 'কেজি', wMin: 56, wMax: 60, rMin: 62, rMax: 66, trend: 'flat', change: '০.০০%' },
    { id: 'aman-coarse', nameBn: 'আমন চাল (মোটা)', category: 'চাল ও ধান', unit: 'কেজি', wMin: 48, wMax: 52, rMin: 53, rMax: 57, trend: 'down', change: '-১.২০%' },
    { id: 'boro-fine', nameBn: 'বোরো চাল (চিকন/মিনিকেট)', category: 'চাল ও ধান', unit: 'কেজি', wMin: 66, wMax: 72, rMin: 74, rMax: 80, trend: 'up', change: '+১.৫০%' },
    { id: 'boro-paddy', nameBn: 'বোরো ধান (শুকনো)', category: 'চাল ও ধান', unit: 'মণ', wMin: 1280, wMax: 1360, rMin: 1380, rMax: 1440, trend: 'up', change: '+২.১০%' },
    { id: 'ata-loose', nameBn: 'আটা (খোলা)', category: 'চাল ও ধান', unit: 'কেজি', wMin: 40, wMax: 44, rMin: 45, rMax: 50, trend: 'flat', change: '০.০০%' },
    { id: 'potato-diamond', nameBn: 'আলু (ডায়মন্ড/কার্ডিনাল)', category: 'আলু ও পেঁয়াজ', unit: 'কেজি', wMin: 30, wMax: 36, rMin: 38, rMax: 44, trend: 'down', change: '-৩.১০%' },
    { id: 'onion-local', nameBn: 'দেশি পেঁয়াজ', category: 'আলু ও পেঁয়াজ', unit: 'কেজি', wMin: 58, wMax: 66, rMin: 70, rMax: 78, trend: 'down', change: '-২.৫০%' },
    { id: 'onion-imp', nameBn: 'আমদানি পেঁয়াজ', category: 'আলু ও পেঁয়াজ', unit: 'কেজি', wMin: 52, wMax: 58, rMin: 62, rMax: 68, trend: 'flat', change: '০.০০%' },
    { id: 'tomato', nameBn: 'পাকা টমেটো', category: 'সবজি', unit: 'কেজি', wMin: 38, wMax: 46, rMin: 50, rMax: 60, trend: 'down', change: '-৪.০০%' },
    { id: 'brinjal', nameBn: 'বেগুন (লম্বা/গোল)', category: 'সবজি', unit: 'কেজি', wMin: 42, wMax: 52, rMin: 55, rMax: 65, trend: 'flat', change: '০.০০%' },
    { id: 'cauliflower', nameBn: 'ফুলকপি', category: 'সবজি', unit: 'পিস', wMin: 25, wMax: 35, rMin: 35, rMax: 45, trend: 'down', change: '-৫.০০%' },
    { id: 'green-chilli', nameBn: 'কাঁচা মরিচ', category: 'মসলা ও ডাল', unit: 'কেজি', wMin: 68, wMax: 80, rMin: 90, rMax: 110, trend: 'up', change: '+৩.২০%' },
    { id: 'garlic-local', nameBn: 'দেশি রসুন', category: 'মসলা ও ডাল', unit: 'কেজি', wMin: 160, wMax: 185, rMin: 195, rMax: 220, trend: 'up', change: '+১.৮০%' },
    { id: 'ginger', nameBn: 'আদা', category: 'মসলা ও ডাল', unit: 'কেজি', wMin: 150, wMax: 175, rMin: 185, rMax: 210, trend: 'flat', change: '০.০০%' },
    { id: 'masur-fine', nameBn: 'মসুর ডাল (চিকন)', category: 'মসলা ও ডাল', unit: 'কেজি', wMin: 122, wMax: 130, rMin: 132, rMax: 140, trend: 'flat', change: '০.০০%' },
    { id: 'soybean-oil', nameBn: 'সয়াবিন তেল (বোতলজাত)', category: 'তেল ও অন্যান্য', unit: 'লিটার', wMin: 162, wMax: 168, rMin: 168, rMax: 175, trend: 'flat', change: '০.০০%' },
    { id: 'farm-egg', nameBn: 'ফার্মের ডিম (লাল)', category: 'তেল ও অন্যান্য', unit: 'হালি', wMin: 42, wMax: 46, rMin: 48, rMax: 52, trend: 'down', change: '-১.৫০%' },
    { id: 'broiler-chicken', nameBn: 'ব্রয়লার মুরগি', category: 'তেল ও অন্যান্য', unit: 'কেজি', wMin: 165, wMax: 178, rMin: 180, rMax: 195, trend: 'up', change: '+১.২০%' },
    { id: 'beef', nameBn: 'গরুর মাংস', category: 'তেল ও অন্যান্য', unit: 'কেজি', wMin: 700, wMax: 730, rMin: 750, rMax: 780, trend: 'flat', change: '০.০০%' }
  ];

  global.AgriData = {
    WEATHER_LOCATIONS,
    BD_DIVISIONS_DISTRICTS,
    DAM_REFERENCE_PRICES,
    DISEASE_KB,
    DAE_PESTICIDES,
    EIL_RULES,
    PLANT_TIPS,
    CROP_ROTATION_PLANS,
    WHOLESALE_RATES,
    OFFICIAL_PORTALS,
    VERIFIED_DAE_OFFICES,
    HELPLINES,
    REAL_NEWS_FALLBACK,
    LOAN_SCHEMES,
    LOAN_STEPS,
    WELFARE_GUIDES,
    LOAN_DOCS
  };
})(window);
