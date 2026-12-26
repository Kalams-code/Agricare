/* ==========================================================================
   AgriCare — Verified Agricultural Knowledge Base & Datasets
   ========================================================================== */
(function (global) {
  'use strict';

  const WEATHER_LOCATIONS = {
    // সিলেট বিভাগ (4)
    'সিলেট': { latitude: 24.8949, longitude: 91.8687 },
    'সুনামগঞ্জ': { latitude: 25.0658, longitude: 91.3950 },
    'মৌলভীবাজার': { latitude: 24.4829, longitude: 91.7774 },
    'হবিগঞ্জ': { latitude: 24.3749, longitude: 91.4155 },
    // ঢাকা বিভাগ (13)
    'ঢাকা': { latitude: 23.8103, longitude: 90.4125 },
    'গাজীপুর': { latitude: 23.9999, longitude: 90.4203 },
    'নারায়ণগঞ্জ': { latitude: 23.6238, longitude: 90.5000 },
    'নরসিংদী': { latitude: 23.9229, longitude: 90.7177 },
    'মুন্সিগঞ্জ': { latitude: 23.5422, longitude: 90.5305 },
    'মানিকগঞ্জ': { latitude: 23.8644, longitude: 90.0047 },
    'টাঙ্গাইল': { latitude: 24.2513, longitude: 89.9167 },
    'কিশোরগঞ্জ': { latitude: 24.4449, longitude: 90.7766 },
    'ফরিদপুর': { latitude: 23.6071, longitude: 89.8429 },
    'গোপালগঞ্জ': { latitude: 23.0051, longitude: 89.8266 },
    'মাদারীপুর': { latitude: 23.1641, longitude: 90.1897 },
    'রাজবাড়ী': { latitude: 23.7574, longitude: 89.6445 },
    'শরীয়তপুর': { latitude: 23.2423, longitude: 90.4348 },
    // চট্টগ্রাম বিভাগ (11)
    'চট্টগ্রাম': { latitude: 22.3569, longitude: 91.7832 },
    'কক্সবাজার': { latitude: 21.4272, longitude: 92.0058 },
    'কুমিল্লা': { latitude: 23.4607, longitude: 91.1809 },
    'ব্রাহ্মণবাড়িয়া': { latitude: 23.9571, longitude: 91.1119 },
    'চাঁদপুর': { latitude: 23.2333, longitude: 90.6713 },
    'নোয়াখালী': { latitude: 22.8696, longitude: 91.0994 },
    'লক্ষ্মীপুর': { latitude: 22.9425, longitude: 90.8412 },
    'ফেনী': { latitude: 23.0159, longitude: 91.3976 },
    'রাঙ্গামাটি': { latitude: 22.6533, longitude: 92.1789 },
    'খাগড়াছড়ি': { latitude: 23.1193, longitude: 91.9847 },
    'বান্দরবান': { latitude: 22.1953, longitude: 92.2184 },
    // রাজশাহী বিভাগ (8)
    'রাজশাহী': { latitude: 24.3745, longitude: 88.6042 },
    'বগুড়া': { latitude: 24.8481, longitude: 89.3730 },
    'নাটোর': { latitude: 24.4206, longitude: 89.0003 },
    'নওগাঁ': { latitude: 24.7936, longitude: 88.9318 },
    'চাঁপাইনবাবগঞ্জ': { latitude: 24.5965, longitude: 88.2775 },
    'পাবনা': { latitude: 24.0064, longitude: 89.2372 },
    'সিরাজগঞ্জ': { latitude: 24.4534, longitude: 89.7007 },
    'জয়পুরহাট': { latitude: 25.0968, longitude: 89.0227 },
    // খুলনা বিভাগ (10)
    'খুলনা': { latitude: 22.8456, longitude: 89.5403 },
    'যশোর': { latitude: 23.1664, longitude: 89.2081 },
    'সাতক্ষীরা': { latitude: 22.7185, longitude: 89.0705 },
    'বাগেরহাট': { latitude: 22.6516, longitude: 89.7859 },
    'কুষ্টিয়া': { latitude: 23.9013, longitude: 89.1205 },
    'চুয়াডাঙ্গা': { latitude: 23.6402, longitude: 88.8418 },
    'মেহেরপুর': { latitude: 23.7622, longitude: 88.6318 },
    'ঝিনাইদহ': { latitude: 23.5448, longitude: 89.1539 },
    'মাগুরা': { latitude: 23.4873, longitude: 89.4199 },
    'নড়াইল': { latitude: 23.1725, longitude: 89.5127 },
    // বরিশাল বিভাগ (6)
    'বরিশাল': { latitude: 22.7010, longitude: 90.3535 },
    'পটুয়াখালী': { latitude: 22.3596, longitude: 90.3299 },
    'ভোলা': { latitude: 22.6859, longitude: 90.6482 },
    'পিরোজপুর': { latitude: 22.5791, longitude: 89.9759 },
    'বরগুনা': { latitude: 22.1591, longitude: 90.1264 },
    'ঝালকাঠি': { latitude: 22.6406, longitude: 90.1987 },
    // রংপুর বিভাগ (8)
    'রংপুর': { latitude: 25.7439, longitude: 89.2752 },
    'দিনাজপুর': { latitude: 25.6217, longitude: 88.6355 },
    'কুড়িগ্রাম': { latitude: 25.8072, longitude: 89.6295 },
    'গাইবান্ধা': { latitude: 25.3288, longitude: 89.5281 },
    'নীলফামারী': { latitude: 25.9318, longitude: 88.8560 },
    'লালমনিরহাট': { latitude: 25.9923, longitude: 89.2847 },
    'পঞ্চগড়': { latitude: 26.3411, longitude: 88.5542 },
    'ঠাকুরগাঁও': { latitude: 26.0337, longitude: 88.4617 },
    // ময়মনসিংহ বিভাগ (4)
    'ময়মনসিংহ': { latitude: 24.7471, longitude: 90.4203 },
    'জামালপুর': { latitude: 24.9375, longitude: 89.9378 },
    'নেত্রকোণা': { latitude: 24.8709, longitude: 90.7279 },
    'শেরপুর': { latitude: 25.0205, longitude: 90.0153 }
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
      id: 'krishi-card',
      icon: 'fa-id-card',
      title: 'কৃষি উপকরণ সহায়তা কার্ড (Krishi Card)',
      points: [
        'সুবিধা: সরকারি সার-বীজ ভর্তুকি, ১০ টাকার ব্যাংক হিসাব, ন্যায্যমূল্যে সরকারি গুদামে ধান বিক্রি ও কৃষি ঋণে অগ্রাধিকার।',
        'কীভাবে পাবেন: আপনার ইউনিয়নের উপসহকারী কৃষি কর্মকর্তা (SAAO) অথবা উপজেলা কৃষি অফিসে জাতীয় পরিচয়পত্র (NID) ও জমির তথ্য নিয়ে আবেদন করুন।'
      ],
      speakText: 'কৃষি উপকরণ সহায়তা কার্ড থাকলে সরকারি সার ও বীজ ভর্তুকি, দশ টাকার ব্যাংক হিসাব, সরকারি গুদামে ধান বিক্রি এবং কৃষি ঋণে অগ্রাধিকার পাওয়া যায়। ইউনিয়নের উপসহকারী কৃষি কর্মকর্তা বা উপজেলা কৃষি অফিসে এনআইডি দিয়ে আবেদন করুন।'
    },
    {
      id: 'incentives',
      icon: 'fa-seedling',
      title: 'সরকারি প্রণোদনা ও পুনর্বাসন কর্মসূচি',
      points: [
        'প্রতি বোরো, আউশ, আমন ও রবি মৌসুমে ক্ষুদ্র ও প্রান্তিক কৃষকদের বিনামূল্যে উফশী/হাইব্রিড বীজ ও রাসায়নিক সার দেওয়া হয়।',
        'মৌসুম শুরুর আগে ইউনিয়ন কৃষি পুনর্বাসন কমিটিতে নিজের নাম তালিকাভুক্ত আছে কিনা যাচাই করুন।'
      ],
      speakText: 'প্রতি মৌসুমে ক্ষুদ্র ও প্রান্তিক কৃষকদের বিনামূল্যে উন্নত বীজ ও সার প্রণোদনা দেওয়া হয়। মৌসুম শুরুর আগে ইউনিয়ন কৃষি পুনর্বাসন কমিটিতে আপনার নাম আছে কিনা নিশ্চিত করুন।'
    },
    {
      id: 'machinery-subsidy',
      icon: 'fa-tractor',
      title: '৫০%–৭০% ভর্তুকিতে কৃষি যন্ত্রপাতি',
      points: [
        'হাওর ও উপকূলীয় অঞ্চলে ৭০% এবং অন্যান্য এলাকায় ৫০% সরকারি ভর্তুকিতে কম্বাইন হারভেস্টার, রিপার ও রাইস ট্রান্সপ্ল্যান্টার পাওয়া যায়।',
        'উপজেলা কৃষি অফিসের যান্ত্রিকীকরণ প্রকল্পের অধীনে নির্ধারিত ফরমে আবেদন করতে হয়।'
      ],
      speakText: 'হাওর ও উপকূলীয় এলাকায় ৭০ শতাংশ এবং অন্য এলাকায় ৫০ শতাংশ সরকারি ভর্তুকিতে কম্বাইন হারভেস্টার, রিপার ও রাইস ট্রান্সপ্ল্যান্টার পাওয়া যায়। উপজেলা কৃষি অফিসে নির্ধারিত ফরমে আবেদন করুন।'
    },
    {
      id: 'procurement',
      icon: 'fa-warehouse',
      title: 'সরকারি গুদামে সরাসরি ধান-চাল বিক্রি (কৃষকের অ্যাপ)',
      points: [
        'খাদ্য অধিদপ্তরের "কৃষকের অ্যাপ" ও কৃষি কার্ডের মাধ্যমে মধ্যস্বত্বভোগী ছাড়াই সরকারি নির্ধারিত ন্যায্যমূল্যে ধান বিক্রি করা যায়।',
        'বিক্রির টাকা সরাসরি আপনার ১০ টাকার ব্যাংক হিসাবে জমা হয়।'
      ],
      speakText: 'খাদ্য অধিদপ্তরের কৃষকের অ্যাপ ও কৃষি কার্ড দিয়ে সরাসরি সরকারি গুদামে ন্যায্যমূল্যে ধান বিক্রি করা যায়। টাকা সরাসরি আপনার দশ টাকার ব্যাংক হিসাবে জমা হবে।'
    },
    {
      id: 'insurance',
      icon: 'fa-umbrella',
      title: 'ফসল ও আবহাওয়া-ভিত্তিক বীমা ও দুর্যোগ ঋণ পুনঃতফসিল',
      points: [
        'অতিবৃষ্টি, বন্যা, খরা বা ঘূর্ণিঝড়ে ফসল ক্ষতিগ্রস্ত হলে সাধারণ বীমা কর্পোরেশন ও পার্টনার ব্যাংক/এনজিও-র আবহাওয়া-সূচক বীমায় ক্ষতিপূরণ মেলে।',
        'বাংলাদেশ ব্যাংকের নির্দেশনা অনুযায়ী প্রাকৃতিক দুর্যোগে ক্ষতিগ্রস্ত কৃষকরা ঋণের কিস্তি স্থগিত বা সহজ শর্তে পুনঃতফসিল (Rescheduling) সুবিধা পেতে পারেন।',
        'ক্ষতির প্রমাণ হিসেবে AgriCare-এ ফসলের তারিখযুক্ত ছবি সংরক্ষণ করুন এবং ৪৮ ঘণ্টার মধ্যে কৃষি অফিসকে জানান।'
      ],
      speakText: 'অতিবৃষ্টি, বন্যা, খরা বা ঘূর্ণিঝড়ে ফসল ক্ষতিগ্রস্ত হলে আবহাওয়া-সূচক বীমায় ক্ষতিপূরণ এবং বাংলাদেশ ব্যাংকের নির্দেশনায় ঋণের কিস্তি পুনঃতফসিল সুবিধা পাওয়া যায়। ক্ষতির প্রমাণ হিসেবে ফসলের তারিখযুক্ত ছবি তুলে রাখুন এবং ৪৮ ঘণ্টার মধ্যে কৃষি অফিসে জানান।',
      isInsurance: true
    }
  ];

  /* Crop-Season Repayment Timeline Data (FY 2026-27 BB Policy Alignment) */
  const CROP_REPAYMENT_TIMELINES = {
    'বোরো ধান': {
      durationMonths: 5,
      graceMonths: 1,
      rateHint: '৭%–৮% (পুনঃঅর্থায়ন)',
      harvestNote: 'বোরো ধান সাধারণত ৪.৫–৫ মাসে পাকে; ফসল কেটে বিক্রি করার পর ১ মাসের মধ্যে পরিশোধ করলে পুনঃঅর্থায়ন ও নবায়ন সুবিধা বজায় থাকে।'
    },
    'আমন ধান': {
      durationMonths: 4,
      graceMonths: 1,
      rateHint: '৭%–৮% (পুনঃঅর্থায়ন)',
      harvestNote: 'রোপা আমন ৪–৪.৫ মাসে সংগ্রহ হয়; ধান কাটার পরপরই ঋণ শোধ করলে ৩ বছরের ঘূর্ণায়মান ঋণ সহজে নবায়ন হয়।'
    },
    'আলু': {
      durationMonths: 3,
      graceMonths: 2,
      rateHint: '৭%–৮% (সাধারণ ফসল ঋণ)',
      harvestNote: 'আলু ৯০–১০০ দিনে তোলা হয়; হিমাগার/বাজার বিক্রির সময় বিবেচনায় ২ মাস বাড়তি সময়সহ পরিশোধের পরিকল্পনা রাখুন।'
    },
    'ডাল/সরিষা': {
      durationMonths: 3,
      graceMonths: 1,
      rateHint: '৪% রেয়াতি সুদ',
      harvestNote: 'সরিষা ও ডাল ৩–৩.৫ মাসে পাকে; নির্ধারিত মেয়াদে পরিশোধ না করলে ৪% ভর্তুকি বাতিল হয়ে সাধারণ সুদ লাগতে পারে।'
    },
    'মসলা/পেঁয়াজ': {
      durationMonths: 4,
      graceMonths: 1,
      rateHint: '৪% রেয়াতি সুদ',
      harvestNote: 'পেঁয়াজ, রসুন ও মরিচ ৪–৫ মাসে সংগ্রহ হয়; সময়মতো শোধ করলে ৪% সরল সুদ সুরক্ষিত থাকে।'
    },
    'ভুট্টা': {
      durationMonths: 4,
      graceMonths: 1,
      rateHint: '৪% রেয়াতি সুদ',
      harvestNote: 'ভুট্টা ৪–৪.৫ মাসে পাকে; আমদানি বিকল্প ফসল হিসেবে ৪% রেয়াতি সুদ সুবিধা প্রযোজ্য।'
    }
  };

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

  function populateDistrictSelect(selectEl, { includeEmpty = true, emptyLabel = 'জেলা নির্বাচন করুন', selectedValue = '', emptyDisabled = false } = {}) {
    if (!selectEl) return;
    while (selectEl.firstChild) selectEl.removeChild(selectEl.firstChild);
    if (includeEmpty) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = emptyLabel;
      if (emptyDisabled) opt.disabled = true;
      selectEl.appendChild(opt);
    }
    Object.entries(BD_DIVISIONS_DISTRICTS).forEach(([division, districts]) => {
      const group = document.createElement('optgroup');
      group.label = `${division} বিভাগ`;
      districts.forEach(district => {
        const opt = document.createElement('option');
        opt.value = district;
        opt.textContent = district;
        group.appendChild(opt);
      });
      selectEl.appendChild(group);
    });
    if (selectedValue) selectEl.value = selectedValue;
  }

  global.AgriData = {
    WEATHER_LOCATIONS,
    BD_DIVISIONS_DISTRICTS,
    ALL_DISTRICTS_BY_DIVISION: BD_DIVISIONS_DISTRICTS,
    populateDistrictSelect,
    DISEASE_KB,
    PLANT_TIPS,
    CROP_ROTATION_PLANS,
    OFFICIAL_PORTALS,
    VERIFIED_DAE_OFFICES,
    HELPLINES,
    LOAN_SCHEMES,
    LOAN_STEPS,
    WELFARE_GUIDES,
    CROP_REPAYMENT_TIMELINES,
    LOAN_DOCS
  };
})(window);
