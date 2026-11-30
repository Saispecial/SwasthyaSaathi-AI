export const SUPPORTED_LANGUAGES = [
  {
    code: 'bn-IN',
    englishName: 'Bengali',
    nativeName: 'বাংলা',
    ttsLocale: 'bn-IN',
    spokenAliases: ['bengali', 'bangla', 'বাংলা', 'বাংলায়'],
  },
  {
    code: 'gu-IN',
    englishName: 'Gujarati',
    nativeName: 'ગુજરાતી',
    ttsLocale: 'gu-IN',
    spokenAliases: ['gujarati', 'ગુજરાતી', 'ગુજરાતીમાં'],
  },
  {
    code: 'hi-IN',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    ttsLocale: 'hi-IN',
    spokenAliases: ['hindi', 'हिन्दी', 'हिंदी', 'हिंदी में'],
  },
  {
    code: 'kn-IN',
    englishName: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    ttsLocale: 'kn-IN',
    spokenAliases: ['kannada', 'ಕನ್ನಡ', 'ಕನ್ನಡದಲ್ಲಿ'],
  },
  {
    code: 'ml-IN',
    englishName: 'Malayalam',
    nativeName: 'മലയാളം',
    ttsLocale: 'ml-IN',
    spokenAliases: ['malayalam', 'മലയാളം', 'മലയാളത്തിൽ'],
  },
  {
    code: 'mr-IN',
    englishName: 'Marathi',
    nativeName: 'मराठी',
    ttsLocale: 'mr-IN',
    spokenAliases: ['marathi', 'मराठी', 'मराठीत', 'मराठीमध्ये'],
  },
  {
    code: 'od-IN',
    englishName: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    ttsLocale: 'or-IN',
    spokenAliases: ['odia', 'oriya', 'ଓଡ଼ିଆ', 'ଓଡିଆ'],
  },
  {
    code: 'pa-IN',
    englishName: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    ttsLocale: 'pa-IN',
    spokenAliases: ['punjabi', 'ਪੰਜਾਬੀ', 'ਪੰਜਾਬੀ ਵਿੱਚ'],
  },
  {
    code: 'ta-IN',
    englishName: 'Tamil',
    nativeName: 'தமிழ்',
    ttsLocale: 'ta-IN',
    spokenAliases: ['tamil', 'தமிழ்', 'தமிழில்'],
  },
  {
    code: 'te-IN',
    englishName: 'Telugu',
    nativeName: 'తెలుగు',
    ttsLocale: 'te-IN',
    spokenAliases: ['telugu', 'తెలుగు', 'తెలుగులో'],
  },
  {
    code: 'en-IN',
    englishName: 'Indian English',
    nativeName: 'English (India)',
    ttsLocale: 'en-IN',
    spokenAliases: ['english', 'indian english', 'inglish', 'अंग्रेजी', 'इंग्रजी'],
  },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export interface LocalizedStrings {
  chooseLanguageTitle: string;
  chooseLanguageHint: string;
  welcomePrompt: string;
  readDocument: string;
  recordMeasurement: string;
  history: string;
  alignGuideHint: string;
  readThisLine: string;
  upperOrLower: string;
  upper: string;
  lower: string;
  thisOne: string;
  yesConfirm: string;
  noCancel: string;
  rescan: string;
  justMyNumber: string;
  lineBelow: string;
  whatDoesItMeasure: string;
  repeatReading: string;
  stopSpeaking: string;
  useSampleDocument: string;
  cameraDeniedInfo: string;
  micDeniedInfo: string;
  printedCopyPrompt: string;
  glareHiddenDigit: (label: string) => string;
  unmatchedValuePrompt: (val: string) => string;
  unclearRowPrompt: string;
  explainUnavailable: string;
  privacyNotice: string;
  sendingAudioBadge: string;
  sendingSelectedTextBadge: string;
  sendingTermBadge: string;
  askMeasurementStart: string;
  confirmBpCurrent: (sys: number, dia: number, timeLabel?: string) => string;
  confirmSingleCurrent: (typeName: string, val: number, unitSpoken: string, timeLabel?: string) => string;
  askTempUnit: (val: number) => string;
  askGlucoseUnit: (val: number) => string;
  askBpMissingHalf: (knownLabel: string, knownVal: number) => string;
  askMissingDigits: (typeName: string) => string;
  unclearSpeechFallbackHint: string;
  holdToSpeak: string;
  saved: string;
  cancelled: string;
  emptyHistory: string;
  confirmDeletePrompt: string;
  deleteBtn: string;
  measurementNames: {
    bp: string;
    pulse: string;
    temperature: string;
    glucose: string;
  };
  unitSpoken: {
    mmHg: string;
    bpm: string;
    celsius: string;
    fahrenheit: string;
    mgdl: string;
    mmoll: string;
  };
  labLineTemplate: (test: string, value: string, unit: string, range: string) => string;
  justNumberTemplate: (value: string, unit: string) => string;
}

export const STRINGS: Record<LanguageCode, LocalizedStrings> = {
  'en-IN': {
    chooseLanguageTitle: 'Choose your language',
    chooseLanguageHint: 'Tap your language or tap the microphone and say its name.',
    welcomePrompt: 'Would you like me to read a document or record a measurement?',
    readDocument: 'Read document',
    recordMeasurement: 'Record measurement',
    history: 'History',
    alignGuideHint: 'Place one printed line inside the horizontal guide, then tap or say “Read this line”.',
    readThisLine: 'Read this line',
    upperOrLower: 'Upper or lower?',
    upper: 'Upper',
    lower: 'Lower',
    thisOne: 'This one?',
    yesConfirm: 'Yes, save',
    noCancel: 'Cancel',
    rescan: 'Rescan line',
    justMyNumber: 'Just my number',
    lineBelow: 'The line below',
    whatDoesItMeasure: 'What does that test measure?',
    repeatReading: 'Repeat',
    stopSpeaking: 'Stop',
    useSampleDocument: 'Try sample document',
    cameraDeniedInfo: 'Camera permission was denied. You can still try a sample printed document below.',
    micDeniedInfo: 'Microphone permission is off. Type your request below — it follows the exact same steps.',
    printedCopyPrompt:
      'This looks like handwriting that cannot be read reliably. Please scan a printed copy or ask your clinic or pharmacist for a printed slip.',
    glareHiddenDigit: (label) =>
      `Glare or smudging hides a digit in ${label || 'this result'}. Please tilt the page slightly and rescan.`,
    unmatchedValuePrompt: (val) =>
      `I found the value ${val}, but cannot match it to its test name. Please keep the full row inside the guide and rescan.`,
    unclearRowPrompt: 'I could not clearly read a printed line inside the guide. Please hold steady and rescan.',
    explainUnavailable:
      'Explanation is unavailable right now. Your selected line is still kept below — tap Repeat to hear it again.',
    privacyNotice:
      'Camera images stay on your phone. Only voice clips or the single selected line/term leave the phone over HTTPS and are never stored.',
    sendingAudioBadge: 'Sending voice clip over HTTPS (not stored)…',
    sendingSelectedTextBadge: 'Sending selected line over HTTPS for translation/voice…',
    sendingTermBadge: 'Sending medical term over HTTPS for plain explanation…',
    askMeasurementStart:
      'Say or type a blood pressure, pulse, temperature, or glucose reading — for example, “My BP is 120 over 80”.',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} over ${dia} millimetres of mercury. Save it with ${timeLabel ? timeLabel : 'the current time'}?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}. Save it with ${timeLabel ? timeLabel : 'the current time'}?`,
    askTempUnit: (val) => `You said ${val} for temperature. Is that in degrees Celsius (°C) or Fahrenheit (°F)?`,
    askGlucoseUnit: (val) => `You said ${val} for blood glucose. Is the unit mg/dL or mmol/L?`,
    askBpMissingHalf: (knownLabel, knownVal) =>
      `I recorded ${knownLabel} ${knownVal} mmHg. What is the other blood pressure number?`,
    askMissingDigits: (typeName) => `I heard ${typeName}, but missed the digits. What is the number?`,
    unclearSpeechFallbackHint:
      'Background sound made that unclear twice. Press and hold to speak, or tap a large button below.',
    holdToSpeak: 'Hold to speak',
    saved: 'Saved',
    cancelled: 'Draft discarded.',
    emptyHistory: 'No saved measurements yet.',
    confirmDeletePrompt: 'Delete this measurement permanently?',
    deleteBtn: 'Confirm delete',
    measurementNames: {
      bp: 'Blood pressure',
      pulse: 'Pulse',
      temperature: 'Temperature',
      glucose: 'Blood glucose',
    },
    unitSpoken: {
      mmHg: 'millimetres of mercury',
      bpm: 'beats per minute',
      celsius: 'degrees Celsius',
      fahrenheit: 'degrees Fahrenheit',
      mgdl: 'milligrams per decilitre (mg/dL)',
      mmoll: 'millimoles per litre (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range
        ? `${test}: result ${value} ${unit}. Printed reference range: ${range}.`
        : `${test}: ${value} ${unit}.`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'hi-IN': {
    chooseLanguageTitle: 'अपनी भाषा चुनें',
    chooseLanguageHint: 'अपनी भाषा दबाएँ या माइक दबाकर भाषा का नाम बोलें।',
    welcomePrompt: 'क्या आप चाहते हैं कि मैं कोई दस्तावेज़ पढ़ूँ या कोई माप दर्ज करूँ?',
    readDocument: 'दस्तावेज़ पढ़ें',
    recordMeasurement: 'माप दर्ज करें',
    history: 'इतिहास',
    alignGuideHint: 'छपी हुई एक पंक्ति को गाइड पट्टी के बीच रखें और “यह पंक्ति पढ़ें” बोलें या टैप करें।',
    readThisLine: 'यह पंक्ति पढ़ें',
    upperOrLower: 'ऊपर वाली या नीचे वाली?',
    upper: 'ऊपर वाली',
    lower: 'नीचे वाली',
    thisOne: 'क्या यह वाली?',
    yesConfirm: 'हाँ, सेव करें',
    noCancel: 'रद्द करें',
    rescan: 'फिर से स्कैन करें',
    justMyNumber: 'सिर्फ मेरा नंबर',
    lineBelow: 'नीचे वाली पंक्ति',
    whatDoesItMeasure: 'यह जाँच क्या मापती है?',
    repeatReading: 'दोहराएँ',
    stopSpeaking: 'रोकें',
    useSampleDocument: 'नमूना दस्तावेज़ देखें',
    cameraDeniedInfo: 'कैमरा अनुमति नहीं मिली। आप नीचे छपे हुए नमूना दस्तावेज़ का उपयोग कर सकते हैं।',
    micDeniedInfo: 'माइक अनुमति बंद है। नीचे लिखकर भेजें — वही प्रक्रिया चलेगी।',
    printedCopyPrompt:
      'यह लिखावट हाथ से लिखी लगती है जिसे सही से पढ़ना संभव नहीं है। कृपया छपी हुई पर्ची स्कैन करें।',
    glareHiddenDigit: (label) =>
      `चमक के कारण ${label || 'इस परिणाम'} का कोई अंक छिप गया है। कृपया कागज़ थोड़ा झुकाकर फिर से स्कैन करें।`,
    unmatchedValuePrompt: (val) =>
      `मुझे संख्या ${val} मिली, पर उसका जाँच नाम स्पष्ट नहीं है। पूरी पंक्ति गाइड में रखकर फिर से स्कैन करें।`,
    unclearRowPrompt: 'गाइड के अंदर छपी पंक्ति साफ़ नहीं दिखी। कृपया फिर से स्कैन करें।',
    explainUnavailable: 'अभी विवरण उपलब्ध नहीं है। आपकी चुनी हुई पंक्ति सुरक्षित है — फिर से सुनने के लिए दोहराएँ दबाएँ।',
    privacyNotice:
      'कैमरे की तस्वीर फोन पर ही रहती है। केवल आवाज़ या चुनी गई एक पंक्ति/शब्द सुरक्षित HTTPS से भेजे जाते हैं और कहीं सहेजे नहीं जाते।',
    sendingAudioBadge: 'आवाज़ सुरक्षित HTTPS से भेजी जा रही है…',
    sendingSelectedTextBadge: 'चुनी गई पंक्ति अनुवाद/आवाज़ के लिए HTTPS से भेजी जा रही है…',
    sendingTermBadge: 'जाँच का नाम सरल जानकारी के लिए HTTPS से भेजा जा रहा है…',
    askMeasurementStart: 'रक्तचाप (BP), नब्ज़ (pulse), तापमान, या शुगर बोलें या लिखें — जैसे “मेरा BP 120 बटा 80 है”।',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} बटा ${dia} मिलीमीटर ऑफ़ मर्करी (mmHg)। क्या इसे ${timeLabel || 'अभी के समय'} के साथ सेव करें?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}। क्या इसे ${timeLabel || 'अभी के समय'} के साथ सेव करें?`,
    askTempUnit: (val) => `आपने तापमान ${val} बताया। क्या यह डिग्री सेल्सियस (°C) है या फ़ारेनहाइट (°F)?`,
    askGlucoseUnit: (val) => `आपने शुगर ${val} बताया। क्या इसकी इकाई mg/dL है या mmol/L?`,
    askBpMissingHalf: (knownLabel, knownVal) => `मैंने ${knownLabel} ${knownVal} mmHg नोट किया। दूसरा BP नंबर क्या है?`,
    askMissingDigits: (typeName) => `मैंने ${typeName} सुना, लेकिन शोर में नंबर स्पष्ट नहीं हुआ। कृपया अंक बोलें या दबाएँ।`,
    unclearSpeechFallbackHint: 'शोर के कारण दो बार आवाज़ स्पष्ट नहीं हुई। बोलने के लिए बटन दबाए रखें या नीचे बड़े विकल्प चुनें।',
    holdToSpeak: 'दबाकर बोलें',
    saved: 'सेव हो गया',
    cancelled: 'ड्राफ़्ट हटा दिया गया।',
    emptyHistory: 'अभी कोई माप सेव नहीं है।',
    confirmDeletePrompt: 'क्या इस माप को स्थायी रूप से हटाएँ?',
    deleteBtn: 'हटाने की पुष्टि करें',
    measurementNames: { bp: 'रक्तचाप (BP)', pulse: 'नब्ज़ (Pulse)', temperature: 'तापमान', glucose: 'ब्लड शुगर' },
    unitSpoken: {
      mmHg: 'मिलीमीटर ऑफ़ मर्करी (mmHg)',
      bpm: 'धड़कन प्रति मिनट (bpm)',
      celsius: 'डिग्री सेल्सियस (°C)',
      fahrenheit: 'डिग्री फ़ारेनहाइट (°F)',
      mgdl: 'मिलीग्राम प्रति डेसीलीटर (mg/dL)',
      mmoll: 'मिलीमोल प्रति लीटर (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: परिणाम ${value} ${unit}। छपी हुई संदर्भ सीमा: ${range}।` : `${test}: ${value} ${unit}।`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'mr-IN': {
    chooseLanguageTitle: 'तुमची भाषा निवडा',
    chooseLanguageHint: 'भाषेवर टॅप करा किंवा माईक दाबून भाषेचे नाव सांगा.',
    welcomePrompt: 'मी कागदपत्र वाचून दाखवू का तुमचे मोजमाप नोंदवू?',
    readDocument: 'कागदपत्र वाचा',
    recordMeasurement: 'मोजमाप नोंदवा',
    history: 'इतिहास',
    alignGuideHint: 'छापील ओळ आडव्या पट्टीत ठेवा आणि “ही ओळ वाचा” म्हणा किंवा टॅप करा.',
    readThisLine: 'ही ओळ वाचा',
    upperOrLower: 'वरची की खालची?',
    upper: 'वरची',
    lower: 'खालची',
    thisOne: 'हीच ओळ का?',
    yesConfirm: 'होय, जतन करा',
    noCancel: 'रद्द करा',
    rescan: 'पुन्हा स्कॅन करा',
    justMyNumber: 'फक्त माझा आकडा',
    lineBelow: 'खालची ओळ',
    whatDoesItMeasure: 'ही चाचणी काय मोजते?',
    repeatReading: 'पुन्हा ऐका',
    stopSpeaking: 'थांबा',
    useSampleDocument: 'नमुना कागदपत्र वापरा',
    cameraDeniedInfo: 'कॅमेरा परवानगी नाकारली आहे. तुम्ही खालील छापील नमुना कागदपत्र तपासू शकता.',
    micDeniedInfo: 'माईक परवानगी बंद आहे. खाली टाइप करा — तीच प्रक्रिया चालेल.',
    printedCopyPrompt:
      'हे हस्ताक्षर अस्पष्ट आहे आणि अचूक वाचता येत नाही. कृपया छापील प्रत किंवा प्रिंटेड चिठ्ठी स्कॅन करा.',
    glareHiddenDigit: (label) =>
      `चमकीमुळे ${label || 'या निकालातील'} एक अंक लपला आहे. कृपया कागद थोडा तिरका करून पुन्हा स्कॅन करा.`,
    unmatchedValuePrompt: (val) =>
      `मला ${val} हा आकडा दिसला, पण त्याचे चाचणी नाव जुळले नाही. कृपया पूर्ण ओळ पट्टीत धरून पुन्हा स्कॅन करा.`,
    unclearRowPrompt: 'पट्टीतील छापील ओळ स्पष्ट दिसली नाही. कृपया पुन्हा स्कॅन करा.',
    explainUnavailable: 'स्पष्टीकरण सध्या उपलब्ध नाही. तुमची निवडलेली ओळ तशीच ठेवली आहे — पुन्हा ऐकण्यासाठी टॅप करा.',
    privacyNotice:
      'कॅमेऱ्यातील फोटो फोनवरच राहतात. फक्त आवाज किंवा निवडलेली एकच ओळ HTTPS द्वारे पाठवली जाते आणि कुठेही साठवली जात नाही.',
    sendingAudioBadge: 'आवाज सुरक्षित HTTPS द्वारे पाठवत आहे…',
    sendingSelectedTextBadge: 'निवडलेली ओळ भाषांतरासाठी HTTPS द्वारे पाठवत आहे…',
    sendingTermBadge: 'चाचणीचे नाव सोप्या माहितीसाठी HTTPS द्वारे पाठवत आहे…',
    askMeasurementStart: 'रक्तदाब (BP), नाडी (pulse), तापमान किंवा साखर सांगा किंवा टाइप करा — उदा. “माझा pulse seventy-eight आहे”.',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} वर ${dia} मिलिमीटर ऑफ मर्क्युरी (mmHg). ${timeLabel || 'आत्ताच्या वेळेसह'} जतन करू का?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}. ${timeLabel || 'आत्ताच्या वेळेसह'} जतन करू का?`,
    askTempUnit: (val) => `तुम्ही तापमान ${val} सांगितले. ते अंश सेल्सिअस (°C) आहे की फॅरेनहाइट (°F)?`,
    askGlucoseUnit: (val) => `तुम्ही साखर ${val} सांगितली. एकक mg/dL आहे की mmol/L?`,
    askBpMissingHalf: (knownLabel, knownVal) => `मी ${knownLabel} ${knownVal} mmHg घेतले. दुसरा रक्तदाब आकडा कोणता आहे?`,
    askMissingDigits: (typeName) => `मला ${typeName} ऐकू आले, पण गोंगाटात आकडा समजला नाही. कृपया अंक सांगा किंवा निवडा.`,
    unclearSpeechFallbackHint: 'दोनदा आवाज अस्पष्ट आला. बोलताना बटण दाबून धरा किंवा खालील मोठे पर्याय वापरा.',
    holdToSpeak: 'दाबून बोला',
    saved: 'जतन केले',
    cancelled: 'मसुदा रद्द केला.',
    emptyHistory: 'अजून कोणतेही मोजमाप जतन केलेले नाही.',
    confirmDeletePrompt: 'हे मोजमाप कायमचे काढून टाकायचे का?',
    deleteBtn: 'हटवण्याची पुष्टी करा',
    measurementNames: { bp: 'रक्तदाब (BP)', pulse: 'नाडी (Pulse)', temperature: 'तापमान', glucose: 'रक्तातील साखर' },
    unitSpoken: {
      mmHg: 'मिलिमीटर ऑफ मर्क्युरी (mmHg)',
      bpm: 'ठोके प्रति मिनिट (bpm)',
      celsius: 'अंश सेल्सिअस (°C)',
      fahrenheit: 'अंश फॅरेनहाइट (°F)',
      mgdl: 'मिलिग्रॅम प्रति डेसिलिटर (mg/dL)',
      mmoll: 'मिलिमोल प्रति लिटर (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: निकाल ${value} ${unit}. छापील संदर्भ मर्यादा: ${range}.` : `${test}: ${value} ${unit}.`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'bn-IN': {
    chooseLanguageTitle: 'আপনার ভাষা বেছে নিন',
    chooseLanguageHint: 'আপনার ভাষায় ট্যাপ করুন বা মাইক চেপে ভাষার নাম বলুন।',
    welcomePrompt: 'আমি কি কোনো নথি পড়ে শোনাব নাকি একটি পরিমাপ রেকর্ড করব?',
    readDocument: 'নথি পড়ুন',
    recordMeasurement: 'পরিমাপ রেকর্ড করুন',
    history: 'ইতিহাস',
    alignGuideHint: 'ছাপা লাইনটি গাইডের ভেতরে রাখুন এবং “এই লাইনটি পড়ুন” বলুন বা ট্যাপ করুন।',
    readThisLine: 'এই লাইনটি পড়ুন',
    upperOrLower: 'উপরেরটি নাকি নিচেরটি?',
    upper: 'উপরেরটি',
    lower: 'নিচেরটি',
    thisOne: 'এটি কি?',
    yesConfirm: 'হ্যাঁ, সেভ করুন',
    noCancel: 'বাতিল করুন',
    rescan: 'আবার স্ক্যান করুন',
    justMyNumber: 'শুধু আমার নম্বর',
    lineBelow: 'নিচের লাইন',
    whatDoesItMeasure: 'এই পরীক্ষাটি কী মাপে?',
    repeatReading: 'আবার শুনুন',
    stopSpeaking: 'থামুন',
    useSampleDocument: 'নমুনা নথি দেখুন',
    cameraDeniedInfo: 'ক্যামেরার অনুমতি দেওয়া হয়নি। নিচে নমুনা নথি ব্যবহার করতে পারেন।',
    micDeniedInfo: 'মাইক্রোফোন বন্ধ আছে। নিচে টাইপ করে লিখুন।',
    printedCopyPrompt: 'এটি হাতের লেখা বলে মনে হচ্ছে যা নিশ্চিতভাবে পড়া যাচ্ছে না। অনুগ্রহ করে ছাপানো কপি স্ক্যান করুন।',
    glareHiddenDigit: (label) => `আলোর ঝলকে ${label || 'ফলাফলের'} একটি সংখ্যা ঢাকা পড়েছে। সামান্য কাত করে আবার স্ক্যান করুন।`,
    unmatchedValuePrompt: (val) => `${val} সংখ্যাটি পাওয়া গেছে কিন্তু পরীক্ষার নামের সাথে মেলেনি। পুরো লাইনটি রেখে আবার স্ক্যান করুন।`,
    unclearRowPrompt: 'গাইডের ভেতরে ছাপা লাইনটি স্পষ্ট নয়। আবার স্ক্যান করুন।',
    explainUnavailable: 'ব্যাখ্যা এখন পাওয়া যাচ্ছে না। আপনার লাইনটি রাখা হয়েছে — আবার শুনতে ট্যাপ করুন।',
    privacyNotice: 'ক্যামেরার ছবি ফোনেই থাকে। শুধু ভয়েস বা নির্বাচিত একটি লাইন HTTPS-এ পাঠানো হয় এবং সংরক্ষণ করা হয় না।',
    sendingAudioBadge: 'ভয়েস নিরাপদে HTTPS-এ পাঠানো হচ্ছে…',
    sendingSelectedTextBadge: 'নির্বাচিত লাইন অনুবাদের জন্য HTTPS-এ পাঠানো হচ্ছে…',
    sendingTermBadge: 'পরীক্ষার নাম সহজ ব্যাখ্যার জন্য পাঠানো হচ্ছে…',
    askMeasurementStart: 'রক্তচাপ (BP), পালস, তাপমাত্রা বা সুগার বলুন বা টাইপ করুন।',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} বাই ${dia} মিলিমিটার অব মার্কারি (mmHg)। ${timeLabel || 'বর্তমান সময়'} দিয়ে সেভ করব?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}। ${timeLabel || 'বর্তমান সময়'} দিয়ে সেভ করব?`,
    askTempUnit: (val) => `তাপমাত্রা ${val} বলেছেন। এটি কি সেলসিয়াস (°C) নাকি ফারেনহাইট (°F)?`,
    askGlucoseUnit: (val) => `সুগার ${val} বলেছেন। একক কি mg/dL নাকি mmol/L?`,
    askBpMissingHalf: (knownLabel, knownVal) => `${knownLabel} ${knownVal} mmHg পাওয়া গেছে। অন্য সংখ্যাটি কত?`,
    askMissingDigits: (typeName) => `${typeName} শুনেছি, কিন্তু সংখ্যাটি বোঝা যায়নি। সংখ্যাটি বলুন বা চাপুন।`,
    unclearSpeechFallbackHint: 'দুবার কথা স্পষ্ট হয়নি। চেপে ধরে বলুন অথবা নিচের বড় বোতাম চাপুন।',
    holdToSpeak: 'চেপে ধরে বলুন',
    saved: 'সেভ হয়েছে',
    cancelled: 'খসড়া বাতিল হয়েছে।',
    emptyHistory: 'এখনো কোনো পরিমাপ সেভ করা হয়নি।',
    confirmDeletePrompt: 'এই পরিমাপটি মুছে ফেলবেন?',
    deleteBtn: 'মুছে ফেলা নিশ্চিত করুন',
    measurementNames: { bp: 'রক্তচাপ (BP)', pulse: 'পালস (নাড়ি)', temperature: 'তাপমাত্রা', glucose: 'ব্লাড সুগার' },
    unitSpoken: {
      mmHg: 'মিলিমিটার অব মার্কারি (mmHg)',
      bpm: 'বিট প্রতি মিনিট (bpm)',
      celsius: 'ডিগ্রি সেলসিয়াস (°C)',
      fahrenheit: 'ডিগ্রি ফারেনহাইট (°F)',
      mgdl: 'মিলিগ্রাম প্রতি ডেসিলিটার (mg/dL)',
      mmoll: 'মিলিমোল প্রতি লিটার (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: ফলাফল ${value} ${unit}। ছাপানো সীমা: ${range}।` : `${test}: ${value} ${unit}।`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'gu-IN': {
    chooseLanguageTitle: 'તમારી ભાષા પસંદ કરો',
    chooseLanguageHint: 'તમારી ભાષા પર ટૅપ કરો અથવા માઇક દબાવી ભાષાનું નામ બોલો.',
    welcomePrompt: 'શું હું દસ્તાવેજ વાંચું કે માપ નોંધું?',
    readDocument: 'દસ્તાવેજ વાંચો',
    recordMeasurement: 'માપ નોંધો',
    history: 'ઇતિહાસ',
    alignGuideHint: 'છાપેલી લીટી આડી પટ્ટીમાં રાખો અને “આ લીટી વાંચો” બોલો અથવા ટૅપ કરો.',
    readThisLine: 'આ લીટી વાંચો',
    upperOrLower: 'ઉપરની કે નીચેની?',
    upper: 'ઉપરની',
    lower: 'નીચેની',
    thisOne: 'આ જ લીટી ને?',
    yesConfirm: 'હા, સેવ કરો',
    noCancel: 'રદ કરો',
    rescan: 'ફરી સ્કેન કરો',
    justMyNumber: 'ફક્ત મારો નંબર',
    lineBelow: 'નીચેની લીટી',
    whatDoesItMeasure: 'આ રિપોર્ટ શું માપે છે?',
    repeatReading: 'ફરી સાંભળો',
    stopSpeaking: 'રોકો',
    useSampleDocument: 'નમૂના દસ્તાવેજ વાપરો',
    cameraDeniedInfo: 'કેમેરાની પરવાનગી નથી. તમે નીચેનો નમૂના દસ્તાવેજ વાપરી શકો છો.',
    micDeniedInfo: 'માઇક બંધ છે. નીચે ટાઇપ કરીને લખો.',
    printedCopyPrompt: 'આ હાથથી લખેલું લાગે છે જે સ્પષ્ટ વાંચી શકાતું નથી. કૃપા કરીને છાપેલી નકલ સ્કેન કરો.',
    glareHiddenDigit: (label) => `પ્રકાશના ચળકાટથી ${label || 'પરિણામનો'} એક અંક દેખાતો નથી. કાગળ થોડો નમાવી ફરી સ્કેન કરો.`,
    unmatchedValuePrompt: (val) => `${val} અંક મળ્યો પણ ટેસ્ટનું નામ જોડાયું નથી. આખી લીટી રાખી ફરી સ્કેન કરો.`,
    unclearRowPrompt: 'પટ્ટીમાં છાપેલી લીટી સ્પષ્ટ નથી. ફરી સ્કેન કરો.',
    explainUnavailable: 'સમજૂતી હાલ ઉપલબ્ધ નથી. તમારી લીટી સચવાયેલી છે — ફરી સાંભળવા ટૅપ કરો.',
    privacyNotice: 'કેમેરાના ફોટા ફોનમાં જ રહે છે. માત્ર અવાજ કે પસંદ કરેલી એક લીટી HTTPS દ્વારા જાય છે અને સંગ્રહાતી નથી.',
    sendingAudioBadge: 'અવાજ સુરક્ષિત HTTPS પર મોકલાઈ રહ્યો છે…',
    sendingSelectedTextBadge: 'પસંદ કરેલી લીટી અનુવાદ માટે મોકલાઈ રહી છે…',
    sendingTermBadge: 'ટેસ્ટનું નામ સરળ સમજૂતી માટે મોકલાઈ રહ્યું છે…',
    askMeasurementStart: 'બ્લડ પ્રેશર (BP), નાડી (pulse), તાપમાન કે સુગર બોલો અથવા ટાઇપ કરો.',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} ઓવર ${dia} મિલીમીટર ઓફ મર્ક્યુરી (mmHg). ${timeLabel || 'હાલના સમય'} સાથે સેવ કરું?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}. ${timeLabel || 'હાલના સમય'} સાથે સેવ કરું?`,
    askTempUnit: (val) => `તાપમાન ${val} કહ્યું. તે સેલ્સિયસ (°C) છે કે ફેરનહીટ (°F)?`,
    askGlucoseUnit: (val) => `સુગર ${val} કહ્યું. એકમ mg/dL છે કે mmol/L?`,
    askBpMissingHalf: (knownLabel, knownVal) => `${knownLabel} ${knownVal} mmHg નોંધ્યું. બીજો BP નંબર શું છે?`,
    askMissingDigits: (typeName) => `${typeName} સંભળાયું, પણ અંક સ્પષ્ટ ન થયો. કૃપા કરીને નંબર બોલો કે દબાવો.`,
    unclearSpeechFallbackHint: 'અવાજ બે વાર અસ્પષ્ટ રહ્યો. બટન દબાવી રાખી બોલો અથવા નીચેના મોટા બટન વાપરો.',
    holdToSpeak: 'દબાવી રાખી બોલો',
    saved: 'સેવ થઈ ગયું',
    cancelled: 'ડ્રાફ્ટ રદ કર્યો.',
    emptyHistory: 'હજુ કોઈ માપ સેવ નથી.',
    confirmDeletePrompt: 'શું આ માપ કાયમ માટે કાઢી નાખવું છે?',
    deleteBtn: 'કાઢી નાખવાની પુષ્ટિ કરો',
    measurementNames: { bp: 'બ્લડ પ્રેશર (BP)', pulse: 'નાડી (Pulse)', temperature: 'તાપમાન', glucose: 'બ્લડ સુગર' },
    unitSpoken: {
      mmHg: 'મિલીમીટર ઓફ મર્ક્યુરી (mmHg)',
      bpm: 'ધબકારા પ્રતિ મિનિટ (bpm)',
      celsius: 'ડિગ્રી સેલ્સિયસ (°C)',
      fahrenheit: 'ડિગ્રી ફેરનહીટ (°F)',
      mgdl: 'મિલીગ્રામ પ્રતિ ડેસિલિટર (mg/dL)',
      mmoll: 'મિલીમોલ પ્રતિ લિટર (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: પરિણામ ${value} ${unit}. છાપેલી મર્યાદા: ${range}.` : `${test}: ${value} ${unit}.`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'kn-IN': {
    chooseLanguageTitle: 'ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    chooseLanguageHint: 'ಭಾಷೆಯನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ ಭಾಷೆಯ ಹೆಸರು ಹೇಳಿ.',
    welcomePrompt: 'ನಾನು ದಾಖಲೆಯನ್ನು ಓದಲೇ ಅಥವಾ ಅಳತೆಯನ್ನು ದಾಖಲಿಸಲೇ?',
    readDocument: 'ದಾಖಲೆ ಓದಿ',
    recordMeasurement: 'ಅಳತೆ ದಾಖಲಿಸಿ',
    history: 'ಇತಿಹಾಸ',
    alignGuideHint: 'ಮುದ್ರಿತ ಸಾಲನ್ನು ಅಡ್ಡ ಪಟ್ಟಿಯೊಳಗೆ ಇಟ್ಟು “ಈ ಸಾಲನ್ನು ಓದಿ” ಎಂದು ಹೇಳಿ ಅಥವಾ ಟ್ಯಾಪ್ ಮಾಡಿ.',
    readThisLine: 'ಈ ಸಾಲನ್ನು ಓದಿ',
    upperOrLower: 'ಮೇಲಿನದೋ ಅಥವಾ ಕೆಳಗಿನದೋ?',
    upper: 'ಮೇಲಿನದು',
    lower: 'ಕೆಳಗಿನದು',
    thisOne: 'ಇದೇ ಸಾಲೇ?',
    yesConfirm: 'ಹೌದು, ಉಳಿಸಿ',
    noCancel: 'ರದ್ದುಮಾಡಿ',
    rescan: 'ಮತ್ತೆ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ',
    justMyNumber: 'ನನ್ನ ಸಂಖ್ಯೆ ಮಾತ್ರ',
    lineBelow: 'ಕೆಳಗಿನ ಸಾಲು',
    whatDoesItMeasure: 'ಈ ಪರೀಕ್ಷೆ ಏನನ್ನು ಅಳೆಯುತ್ತದೆ?',
    repeatReading: 'ಮತ್ತೆ ಕೇಳಿ',
    stopSpeaking: 'ನಿಲ್ಲಿಸಿ',
    useSampleDocument: 'ಮಾದರಿ ದಾಖಲೆ ಬಳಸಿ',
    cameraDeniedInfo: 'ಕ್ಯಾಮೆರಾ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಕೆಳಗಿನ ಮಾದರಿ ದಾಖಲೆಯನ್ನು ಬಳಸಿ.',
    micDeniedInfo: 'ಮೈಕ್ ಅನುಮತಿ ಆಫ್ ಆಗಿದೆ. ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
    printedCopyPrompt: 'ಇದು ಕೈಬರಹದಂತೆ ಕಾಣುತ್ತಿದೆ ಮತ್ತು ಸ್ಪಷ್ಟವಾಗಿ ಓದಲಾಗುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ಮುದ್ರಿತ ಪ್ರತಿಯನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ.',
    glareHiddenDigit: (label) => `ಬೆಳಕಿನ ಹೊಳಪಿನಿಂದ ${label || 'ಫಲಿತಾಂಶದ'} ಅಂಕಿ ಮರೆಯಾಗಿದೆ. ಸ್ವಲ್ಪ ಓರೆಯಾಗಿ ಹಿಡಿದು ಮತ್ತೆ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ.`,
    unmatchedValuePrompt: (val) => `${val} ಸಂಖ್ಯೆ ಸಿಕ್ಕಿದೆ ಆದರೆ ಪರೀಕ್ಷೆಯ ಹೆಸರು ಹೊಂದಾಣಿಕೆಯಾಗಿಲ್ಲ. ಪೂರ್ಣ ಸಾಲನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ.`,
    unclearRowPrompt: 'ಮಾರ್ಗದರ್ಶಿ ಪಟ್ಟಿಯಲ್ಲಿ ಸಾಲು ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ಮತ್ತೆ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ.',
    explainUnavailable: 'ವಿವರಣೆ ಈಗ ಲಭ್ಯವಿಲ್ಲ. ಆಯ್ಕೆಮಾಡಿದ ಸಾಲು ಉಳಿದಿದೆ — ಮತ್ತೆ ಕೇಳಲು ಟ್ಯಾಪ್ ಮಾಡಿ.',
    privacyNotice: 'ಕ್ಯಾಮೆರಾ ಚಿತ್ರಗಳು ಫೋನ್‌ನಲ್ಲೇ ಇರುತ್ತವೆ. ಧ್ವನಿ ಅಥವಾ ಆಯ್ಕೆಮಾಡಿದ ಸಾಲು ಮಾತ್ರ HTTPS ಮೂಲಕ ಹೋಗುತ್ತದೆ ಮತ್ತು ಸಂಗ್ರಹವಾಗುವುದಿಲ್ಲ.',
    sendingAudioBadge: 'ಧ್ವನಿಯನ್ನು HTTPS ಮೂಲಕ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…',
    sendingSelectedTextBadge: 'ಆಯ್ದ ಸಾಲನ್ನು ಅನುವಾದಕ್ಕಾಗಿ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…',
    sendingTermBadge: 'ಪರೀಕ್ಷೆಯ ಹೆಸರನ್ನು ಸರಳ ವಿವರಣೆಗಾಗಿ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…',
    askMeasurementStart: 'ರಕ್ತದೊತ್ತಡ (BP), ನಾಡಿ (pulse), ತಾಪಮಾನ ಅಥವಾ ಶುಗರ್ ಹೇಳಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} ಓವರ್ ${dia} ಮಿಲಿಮೀಟರ್ ಆಫ್ ಮರ್ಕ್ಯುರಿ (mmHg). ${timeLabel || 'ಪ್ರಸ್ತುತ ಸಮಯದೊಂದಿಗೆ'} ಉಳಿಸಲೇ?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}. ${timeLabel || 'ಪ್ರಸ್ತುತ ಸಮಯದೊಂದಿಗೆ'} ಉಳಿಸಲೇ?`,
    askTempUnit: (val) => `ತಾಪಮಾನ ${val} ಹೇಳಿದ್ದೀರಿ. ಇದು ಸೆಲ್ಸಿಯಸ್ (°C) ಅಥವಾ ಫ್ಯಾರನ್‌ಹೀಟ್ (°F)?`,
    askGlucoseUnit: (val) => `ಶುಗರ್ ${val} ಹೇಳಿದ್ದೀರಿ. ಘಟಕ mg/dL ಅಥವಾ mmol/L?`,
    askBpMissingHalf: (knownLabel, knownVal) => `${knownLabel} ${knownVal} mmHg ದಾಖಲಾಗಿದೆ. ಇನ್ನೊಂದು BP ಸಂಖ್ಯೆ ಎಷ್ಟು?`,
    askMissingDigits: (typeName) => `${typeName} ಕೇಳಿಸಿತು, ಆದರೆ ಸಂಖ್ಯೆ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ಅಂಕಿಗಳನ್ನು ಹೇಳಿ ಅಥವಾ ಒತ್ತಿ.`,
    unclearSpeechFallbackHint: 'ಎರಡು ಬಾರಿ ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ಒತ್ತಿ ಹಿಡಿದು ಮಾತನಾಡಿ ಅಥವಾ ಕೆಳಗಿನ ದೊಡ್ಡ ಬಟನ್ ಬಳಸಿ.',
    holdToSpeak: 'ಒತ್ತಿ ಹಿಡಿದು ಮಾತನಾಡಿ',
    saved: 'ಉಳಿಸಲಾಗಿದೆ',
    cancelled: 'ಕರಡು ರದ್ದುಗೊಂಡಿದೆ.',
    emptyHistory: 'ಯಾವುದೇ ಅಳತೆಗಳನ್ನು ಇನ್ನೂ ಉಳಿಸಲಾಗಿಲ್ಲ.',
    confirmDeletePrompt: 'ಈ ಅಳತೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲೇ?',
    deleteBtn: 'ಅಳಿಸುವುದನ್ನು ದೃಢೀಕರಿಸಿ',
    measurementNames: { bp: 'ರಕ್ತದೊತ್ತಡ (BP)', pulse: 'ನಾಡಿಮಿಡಿತ (Pulse)', temperature: 'ತಾಪಮಾನ', glucose: 'ರಕ್ತದ ಸಕ್ಕರೆ' },
    unitSpoken: {
      mmHg: 'ಮಿಲಿಮೀಟರ್ ಆಫ್ ಮರ್ಕ್ಯುರಿ (mmHg)',
      bpm: 'ಬಡಿತ ಪ್ರತಿ ನಿಮಿಷಕ್ಕೆ (bpm)',
      celsius: 'ಡಿಗ್ರಿ ಸೆಲ್ಸಿಯಸ್ (°C)',
      fahrenheit: 'ಡಿಗ್ರಿ ಫ್ಯಾರನ್‌ಹೀಟ್ (°F)',
      mgdl: 'ಮಿಲಿಗ್ರಾಂ ಪ್ರತಿ ಡೆಸಿಲೀಟರ್ (mg/dL)',
      mmoll: 'ಮಿಲಿಮೋಲ್ ಪ್ರತಿ ಲೀಟರ್ (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: ಫಲಿತಾಂಶ ${value} ${unit}. ಮುದ್ರಿತ ಮಿತಿ: ${range}.` : `${test}: ${value} ${unit}.`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'ml-IN': {
    chooseLanguageTitle: 'നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക',
    chooseLanguageHint: 'ഭാഷയിൽ ടാപ്പ് ചെയ്യുക അല്ലെങ്കിൽ മൈക്കിൽ അമർത്തി ഭാഷയുടെ പേര് പറയുക.',
    welcomePrompt: 'ഞാൻ ഒരു രേഖ വായിക്കണോ അതോ ഒരു അളവ് രേഖപ്പെടുത്തണോ?',
    readDocument: 'രേഖ വായിക്കുക',
    recordMeasurement: 'അളവ് രേഖപ്പെടുത്തുക',
    history: 'ചരിത്രം',
    alignGuideHint: 'അച്ചടിച്ച വരി ഗൈഡിനുള്ളിൽ വെച്ച് “ഈ വരി വായിക്കുക” എന്ന് പറയുക അല്ലെങ്കിൽ ടാപ്പ് ചെയ്യുക.',
    readThisLine: 'ഈ വരി വായിക്കുക',
    upperOrLower: 'മുകളിലത്തേതോ താഴത്തേതോ?',
    upper: 'മുകളിലത്തേത്',
    lower: 'താഴത്തേത്',
    thisOne: 'ഇതാണോ?',
    yesConfirm: 'അതെ, സേവ് ചെയ്യുക',
    noCancel: 'റദ്ദാക്കുക',
    rescan: 'വീണ്ടും സ്കാൻ ചെയ്യുക',
    justMyNumber: 'എന്റെ നമ്പർ മാത്രം',
    lineBelow: 'താഴത്തെ വരി',
    whatDoesItMeasure: 'ഈ പരിശോധന എന്താണ് അളക്കുന്നത്?',
    repeatReading: 'വീണ്ടും കേൾക്കുക',
    stopSpeaking: 'നിർത്തുക',
    useSampleDocument: 'മാതൃകാ രേഖ ഉപയോഗിക്കുക',
    cameraDeniedInfo: 'ക്യാമറ അനുമതി ലഭിച്ചില്ല. താഴെയുള്ള മാതൃകാ രേഖ ഉപയോഗിക്കാം.',
    micDeniedInfo: 'മൈക്ക് അനുമതി ഓഫ് ആണ്. താഴെ ടൈപ്പ് ചെയ്യുക.',
    printedCopyPrompt: 'ഇത് കൈയക്ഷരമാണെന്ന് തോന്നുന്നു, വ്യക്തമായി വായിക്കാനാകില്ല. അച്ചടിച്ച പകർപ്പ് സ്കാൻ ചെയ്യുക.',
    glareHiddenDigit: (label) => `പ്രകാശം കാരണം ${label || 'ഫലത്തിലെ'} ഒരു അക്കം മറഞ്ഞിരിക്കുന്നു. അല്പം ചരിച്ച് വീണ്ടും സ്കാൻ ചെയ്യുക.`,
    unmatchedValuePrompt: (val) => `${val} എന്ന സംഖ്യ കണ്ടു, പക്ഷേ പരിശോധനയുടെ പേര് വ്യക്തമല്ല. മുഴുവൻ വരിയും സ്കാൻ ചെയ്യുക.`,
    unclearRowPrompt: 'ഗൈഡിനുള്ളിലെ വരി വ്യക്തമല്ല. വീണ്ടും സ്കാൻ ചെയ്യുക.',
    explainUnavailable: 'വിശദീകരണം ഇപ്പോൾ ലഭ്യമല്ല. തിരഞ്ഞെടുത്ത വരി സൂക്ഷിച്ചിട്ടുണ്ട് — വീണ്ടും കേൾക്കാൻ അമർത്തുക.',
    privacyNotice: 'ക്യാമറ ചിത്രങ്ങൾ ഫോണിൽ തന്നെ തുടരും. ശബ്ദമോ തിരഞ്ഞെടുത്ത വരിയോ മാത്രമേ HTTPS വഴി അയയ്ക്കൂ, അവ സൂക്ഷിക്കില്ല.',
    sendingAudioBadge: 'ശബ്ദം സുരക്ഷിതമായി HTTPS വഴി അയയ്ക്കുന്നു…',
    sendingSelectedTextBadge: 'തിരഞ്ഞെടുത്ത വരി വിവർത്തനത്തിനായി അയയ്ക്കുന്നു…',
    sendingTermBadge: 'പരിശോധനയുടെ പേര് ലളിതമായ വിശദീകരണത്തിനായി അയയ്ക്കുന്നു…',
    askMeasurementStart: 'രക്തസമ്മർദ്ദം (BP), പൾസ്, താപനില അല്ലെങ്കിൽ ഷുഗർ പറയുക അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യുക.',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} ഓവർ ${dia} മില്ലിമീറ്റർ ഓഫ് മെർക്കുറി (mmHg). ${timeLabel || 'ഇപ്പോഴത്തെ സമയത്തിനൊപ്പം'} സേവ് ചെയ്യട്ടേ?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}. ${timeLabel || 'ഇപ്പോഴത്തെ സമയത്തിനൊപ്പം'} സേവ് ചെയ്യട്ടേ?`,
    askTempUnit: (val) => `താപനില ${val} എന്ന് പറഞ്ഞു. അത് സെൽഷ്യസ് (°C) ആണോ ഫാരൻഹീറ്റ് (°F) ആണോ?`,
    askGlucoseUnit: (val) => `ഷുഗർ ${val} എന്ന് പറഞ്ഞു. യൂണിറ്റ് mg/dL ആണോ mmol/L ആണോ?`,
    askBpMissingHalf: (knownLabel, knownVal) => `${knownLabel} ${knownVal} mmHg രേഖപ്പെടുത്തി. മറ്റേ BP നമ്പർ എത്രയാണ്?`,
    askMissingDigits: (typeName) => `${typeName} കേട്ടു, പക്ഷേ അക്കങ്ങൾ വ്യക്തമായില്ല. നമ്പർ പറയുക അല്ലെങ്കിൽ ടാപ്പ് ചെയ്യുക.`,
    unclearSpeechFallbackHint: 'രണ്ടുതവണ ശബ്ദം വ്യക്തമായില്ല. അമർത്തിപ്പിടിച്ച് സംസാരിക്കുക അല്ലെങ്കിൽ താഴെയുള്ള വലിയ ബട്ടണുകൾ ഉപയോഗിക്കുക.',
    holdToSpeak: 'അമർത്തിപ്പിടിച്ച് പറയുക',
    saved: 'സേവ് ചെയ്തു',
    cancelled: 'ഡ്രാഫ്റ്റ് റദ്ദാക്കി.',
    emptyHistory: 'ഇതുവരെ അളവുകളൊന്നും സേവ് ചെയ്തിട്ടില്ല.',
    confirmDeletePrompt: 'ഈ അളവ് സ്ഥിരമായി നീക്കം ചെയ്യണോ?',
    deleteBtn: 'നീക്കം ചെയ്യൽ സ്ഥിരീകരിക്കുക',
    measurementNames: { bp: 'രക്തസമ്മർദ്ദം (BP)', pulse: 'പൾസ് (നാഡി)', temperature: 'താപനില', glucose: 'ബ്ലഡ് ഷുഗർ' },
    unitSpoken: {
      mmHg: 'മില്ലിമീറ്റർ ഓഫ് മെർക്കുറി (mmHg)',
      bpm: 'മിടിപ്പ് പ്രതി മിനിറ്റ് (bpm)',
      celsius: 'ഡിഗ്രി സെൽഷ്യസ് (°C)',
      fahrenheit: 'ഡിഗ്രി ഫാരൻഹീറ്റ് (°F)',
      mgdl: 'മില്ലിഗ്രാം പെർ ഡെസിലിറ്റർ (mg/dL)',
      mmoll: 'മില്ലിമോൾ പെർ ലിറ്റർ (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: ഫലം ${value} ${unit}. അച്ചടിച്ച പരിധി: ${range}.` : `${test}: ${value} ${unit}.`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'od-IN': {
    chooseLanguageTitle: 'ଆପଣଙ୍କ ଭାଷା ବାଛନ୍ତୁ',
    chooseLanguageHint: 'ଭାଷା ଉପରେ ଟ୍ୟାପ୍ କରନ୍ତୁ କିମ୍ବା ମାଇକ୍ ଦବାଇ ଭାଷାର ନାମ କୁହନ୍ତୁ।',
    welcomePrompt: 'ମୁଁ କୌଣସି କାଗଜପତ୍ର ପଢ଼ିବି କି ଏକ ମାପ ରେକର୍ଡ କରିବି?',
    readDocument: 'କାଗଜପତ୍ର ପଢ଼ନ୍ତୁ',
    recordMeasurement: 'ମାପ ରେକର୍ଡ କରନ୍ତୁ',
    history: 'ଇତିହାସ',
    alignGuideHint: 'ଛପା ଧାଡ଼ିକୁ ଗାଇଡ୍ ଭିତରେ ରଖି “ଏହି ଧାଡ଼ି ପଢ଼ନ୍ତୁ” କୁହନ୍ତୁ କିମ୍ବା ଟ୍ୟାପ୍ କରନ୍ତୁ।',
    readThisLine: 'ଏହି ଧାଡ଼ି ପଢ଼ନ୍ତୁ',
    upperOrLower: 'ଉପର ଧାଡ଼ି ନା ତଳ ଧାଡ଼ି?',
    upper: 'ଉପର ଧାଡ଼ି',
    lower: 'ତଳ ଧାଡ଼ି',
    thisOne: 'ଏହି ଧାଡ଼ି କି?',
    yesConfirm: 'ହଁ, ସେଭ୍ କରନ୍ତୁ',
    noCancel: 'ବାତିଲ୍ କରନ୍ତୁ',
    rescan: 'ପୁଣି ସ୍କାନ୍ କରନ୍ତୁ',
    justMyNumber: 'କେବଳ ମୋ ନମ୍ବର',
    lineBelow: 'ତଳ ଧାଡ଼ି',
    whatDoesItMeasure: 'ଏହି ପରୀକ୍ଷା କଣ ମାପିଥାଏ?',
    repeatReading: 'ପୁଣି ଶୁଣନ୍ତୁ',
    stopSpeaking: 'ଅଟକାନ୍ତୁ',
    useSampleDocument: 'ନମୁନା କାଗଜପତ୍ର ଦେଖନ୍ତୁ',
    cameraDeniedInfo: 'କ୍ୟାମେରା ଅନୁମତି ମିଳିନାହିଁ। ତଳେ ଥିବା ନମୁନା କାଗଜପତ୍ର ବ୍ୟବହାର କରନ୍ତୁ।',
    micDeniedInfo: 'ମାଇକ୍ ବନ୍ଦ ଅଛି। ତଳେ ଟାଇପ୍ କରି ଲେଖନ୍ତୁ।',
    printedCopyPrompt: 'ଏହା ହାତଲେଖା ପରି ଦେଖାଯାଉଛି ଯାହା ସ୍ପଷ୍ଟ ପଢ଼ିହେବ ନାହିଁ। ଦୟାକରି ଛପା କପି ସ୍କାନ୍ କରନ୍ତୁ।',
    glareHiddenDigit: (label) => `ଆଲୋକ ଚମକ ଯୋଗୁଁ ${label || 'ଫଳାଫଳର'} ଗୋଟିଏ ଅଙ୍କ ଲୁଚିଯାଇଛି। ଟିକିଏ ବଙ୍କା କରି ପୁଣି ସ୍କାନ୍ କରନ୍ତୁ।`,
    unmatchedValuePrompt: (val) => `${val} ସଂଖ୍ୟା ମିଳିଲା କିନ୍ତୁ ପରୀକ୍ଷା ନାମ ମିଶିଲା ନାହିଁ। ପୂରା ଧାଡ଼ି ରଖି ପୁଣି ସ୍କାନ୍ କରନ୍ତୁ।`,
    unclearRowPrompt: 'ଗାଇଡ୍ ଭିତରେ ଛପା ଧାଡ଼ି ସ୍ପଷ୍ଟ ନାହିଁ। ପୁଣି ସ୍କାନ୍ କରନ୍ତୁ।',
    explainUnavailable: 'ବ୍ୟାଖ୍ୟା ଏବେ ଉପଲବ୍ଧ ନାହିଁ। ଆପଣଙ୍କ ଧାଡ଼ି ସୁରକ୍ଷିତ ଅଛି — ପୁଣି ଶୁଣିବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ।',
    privacyNotice: 'କ୍ୟାମେରା ଫଟୋ ଫୋନ୍‌ରେ ରହେ। କେବଳ ସ୍ୱର କିମ୍ବା ବଛାଯାଇଥିବା ଗୋଟିଏ ଧାଡ଼ି HTTPS ରେ ଯାଏ ଏବଂ ସେଭ୍ ହୁଏ ନାହିଁ।',
    sendingAudioBadge: 'ସ୍ୱର ସୁରକ୍ଷିତ HTTPS ରେ ପଠାଯାଉଛି…',
    sendingSelectedTextBadge: 'ବଛା ଧାଡ଼ି ଅନୁବାଦ ପାଇଁ ପଠାଯାଉଛି…',
    sendingTermBadge: 'ପରୀକ୍ଷା ନାମ ସହଜ ବୁଝାମଣା ପାଇଁ ପଠାଯାଉଛି…',
    askMeasurementStart: 'ରକ୍ତଚାପ (BP), ନାଡ଼ି (pulse), ତାପମାତ୍ରା କିମ୍ବା ସୁଗାର କୁହନ୍ତୁ ବା ଟାଇପ୍ କରନ୍ତୁ।',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} ଓଭର ${dia} ମିଲିମିଟର ଅଫ୍ ମର୍କୁରୀ (mmHg)। ${timeLabel || 'ବର୍ତ୍ତମାନ ସମୟ'} ସହ ସେଭ୍ କରିବି କି?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}। ${timeLabel || 'ବର୍ତ୍ତମାନ ସମୟ'} ସହ ସେଭ୍ କରିବି କି?`,
    askTempUnit: (val) => `ତାପମାତ୍ରା ${val} କହିଲେ। ଏହା ସେଲସିୟସ୍ (°C) ନା ଫାରେନହାଇଟ୍ (°F)?`,
    askGlucoseUnit: (val) => `ସୁଗାର ${val} କହିଲେ। ଏକକ mg/dL ନା mmol/L?`,
    askBpMissingHalf: (knownLabel, knownVal) => `${knownLabel} ${knownVal} mmHg ରଖାଗଲା। ଅନ୍ୟ BP ନମ୍ବର କେତେ?`,
    askMissingDigits: (typeName) => `${typeName} ଶୁଣିଲି, କିନ୍ତୁ ଅଙ୍କ ବୁଝାପଡ଼ିଲା ନାହିଁ। ଦୟାକରି ନମ୍ବର କୁହନ୍ତୁ।`,
    unclearSpeechFallbackHint: 'ଦୁଇଥର ସ୍ୱର ଅସ୍ପଷ୍ଟ ରହିଲା। ଦବାଇ ଧରି କୁହନ୍ତୁ କିମ୍ବା ତଳ ବଡ଼ ବଟନ୍ ବାଛନ୍ତୁ।',
    holdToSpeak: 'ଦବାଇ ଧରି କୁହନ୍ତୁ',
    saved: 'ସେଭ୍ ହେଲା',
    cancelled: 'ଡ୍ରାଫ୍ଟ ବାତିଲ୍ ହେଲା।',
    emptyHistory: 'ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ମାପ ସେଭ୍ ହୋଇନାହିଁ।',
    confirmDeletePrompt: 'ଏହି ମାପକୁ ସବୁଦିନ ପାଇଁ ଡିଲିଟ୍ କରିବେ କି?',
    deleteBtn: 'ଡିଲିଟ୍ ନିଶ୍ଚିତ କରନ୍ତୁ',
    measurementNames: { bp: 'ରକ୍ତଚାପ (BP)', pulse: 'ନାଡ଼ି (Pulse)', temperature: 'ତାପମାତ୍ରା', glucose: 'ବ୍ଲଡ୍ ସୁଗାର' },
    unitSpoken: {
      mmHg: 'ମିଲିମିଟର ଅଫ୍ ମର୍କୁରୀ (mmHg)',
      bpm: 'ସ୍ପନ୍ଦନ ପ୍ରତି ମିନିଟ୍ (bpm)',
      celsius: 'ଡିଗ୍ରୀ ସେଲସିୟସ୍ (°C)',
      fahrenheit: 'ଡିଗ୍ରୀ ଫାରେନହାଇଟ୍ (°F)',
      mgdl: 'ମିଲିଗ୍ରାମ୍ ପ୍ରତି ଡେସିଲିଟର (mg/dL)',
      mmoll: 'ମିଲିମୋଲ୍ ପ୍ରତି ଲିଟର (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: ଫଳାଫଳ ${value} ${unit}। ଛପା ସୀମା: ${range}।` : `${test}: ${value} ${unit}।`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'pa-IN': {
    chooseLanguageTitle: 'ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ',
    chooseLanguageHint: 'ਆਪਣੀ ਭਾਸ਼ਾ ਤੇ ਟੈਪ ਕਰੋ ਜਾਂ ਮਾਈਕ ਦਬਾ ਕੇ ਭਾਸ਼ਾ ਦਾ ਨਾਮ ਬੋਲੋ।',
    welcomePrompt: 'ਕੀ ਤੁਸੀਂ ਚਾਹੁੰਦੇ ਹੋ ਕਿ ਮੈਂ ਕੋਈ ਦਸਤਾਵੇਜ਼ ਪੜ੍ਹਾਂ ਜਾਂ ਕੋਈ ਮਾਪ ਦਰਜ ਕਰਾਂ?',
    readDocument: 'ਦਸਤਾਵੇਜ਼ ਪੜ੍ਹੋ',
    recordMeasurement: 'ਮਾਪ ਦਰਜ ਕਰੋ',
    history: 'ਇਤਿਹਾਸ',
    alignGuideHint: 'ਛਪੀ ਲਾਈਨ ਨੂੰ ਗਾਈਡ ਪੱਟੀ ਵਿੱਚ ਰੱਖੋ ਅਤੇ “ਇਹ ਲਾਈਨ ਪੜ੍ਹੋ” ਬੋਲੋ ਜਾਂ ਟੈਪ ਕਰੋ।',
    readThisLine: 'ਇਹ ਲਾਈਨ ਪੜ੍ਹੋ',
    upperOrLower: 'ਉੱਪਰ ਵਾਲੀ ਜਾਂ ਹੇਠਾਂ ਵਾਲੀ?',
    upper: 'ਉੱਪਰ ਵਾਲੀ',
    lower: 'ਹੇਠਾਂ ਵਾਲੀ',
    thisOne: 'ਕੀ ਇਹ ਵਾਲੀ?',
    yesConfirm: 'ਹਾਂ, ਸੇਵ ਕਰੋ',
    noCancel: 'ਰੱਦ ਕਰੋ',
    rescan: 'ਦੁਬਾਰਾ ਸਕੈਨ ਕਰੋ',
    justMyNumber: 'ਸਿਰਫ਼ ਮੇਰਾ ਨੰਬਰ',
    lineBelow: 'ਹੇਠਲੀ ਲਾਈਨ',
    whatDoesItMeasure: 'ਇਹ ਟੈਸਟ ਕੀ ਮਾਪਦਾ ਹੈ?',
    repeatReading: 'ਦੁਬਾਰਾ ਸੁਣੋ',
    stopSpeaking: 'ਰੋਕੋ',
    useSampleDocument: 'ਨਮੂਨਾ ਦਸਤਾਵੇਜ਼ ਵਰਤੋ',
    cameraDeniedInfo: 'ਕੈਮਰਾ ਇਜਾਜ਼ਤ ਨਹੀਂ ਮਿਲੀ। ਤੁਸੀਂ ਹੇਠਾਂ ਨਮੂਨਾ ਦਸਤਾਵੇਜ਼ ਵਰਤ ਸਕਦੇ ਹੋ।',
    micDeniedInfo: 'ਮਾਈਕ ਬੰਦ ਹੈ। ਹੇਠਾਂ ਟਾਈਪ ਕਰਕੇ ਲਿਖੋ।',
    printedCopyPrompt: 'ਇਹ ਹੱਥ ਲਿਖਤ ਲੱਗਦੀ ਹੈ ਜੋ ਸਾਫ਼ ਨਹੀਂ ਪੜ੍ਹੀ ਜਾ ਸਕਦੀ। ਕਿਰਪਾ ਕਰਕੇ ਛਪੀ ਹੋਈ ਪਰਚੀ ਸਕੈਨ ਕਰੋ।',
    glareHiddenDigit: (label) => `ਚਮਕ ਕਾਰਨ ${label || 'ਨਤੀਜੇ'} ਦਾ ਇੱਕ ਅੰਕ ਲੁਕ ਗਿਆ ਹੈ। ਕਾਗਜ਼ ਥੋੜ੍ਹਾ ਟੇਢਾ ਕਰਕੇ ਦੁਬਾਰਾ ਸਕੈਨ ਕਰੋ।`,
    unmatchedValuePrompt: (val) => `${val} ਨੰਬਰ ਮਿਲਿਆ ਪਰ ਟੈਸਟ ਦਾ ਨਾਮ ਨਹੀਂ ਜੁੜਿਆ। ਪੂਰੀ ਲਾਈਨ ਗਾਈਡ ਵਿੱਚ ਰੱਖ ਕੇ ਸਕੈਨ ਕਰੋ।`,
    unclearRowPrompt: 'ਗਾਈਡ ਵਿੱਚ ਛਪੀ ਲਾਈਨ ਸਾਫ਼ ਨਹੀਂ ਦਿਸੀ। ਦੁਬਾਰਾ ਸਕੈਨ ਕਰੋ।',
    explainUnavailable: 'ਜਾਣਕਾਰੀ ਹਾਲੇ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਤੁਹਾਡੀ ਚੁਣੀ ਲਾਈਨ ਸੁਰੱਖਿਅਤ ਹੈ — ਦੁਬਾਰਾ ਸੁਣਨ ਲਈ ਟੈਪ ਕਰੋ।',
    privacyNotice: 'ਕੈਮਰੇ ਦੀਆਂ ਤਸਵੀਰਾਂ ਫ਼ੋਨ ਤੇ ਹੀ ਰਹਿੰਦੀਆਂ ਹਨ। ਸਿਰਫ਼ ਆਵਾਜ਼ ਜਾਂ ਚੁਣੀ ਲਾਈਨ HTTPS ਰਾਹੀਂ ਜਾਂਦੀ ਹੈ ਅਤੇ ਸਟੋਰ ਨਹੀਂ ਹੁੰਦੀ।',
    sendingAudioBadge: 'ਆਵਾਜ਼ ਸੁਰੱਖਿਅਤ HTTPS ਰਾਹੀਂ ਭੇਜੀ ਜਾ ਰਹੀ ਹੈ…',
    sendingSelectedTextBadge: 'ਚੁਣੀ ਲਾਈਨ ਅਨੁਵਾਦ ਲਈ ਭੇਜੀ ਜਾ ਰਹੀ ਹੈ…',
    sendingTermBadge: 'ਟੈਸਟ ਦਾ ਨਾਮ ਸਰਲ ਜਾਣਕਾਰੀ ਲਈ ਭੇਜਿਆ ਜਾ ਰਿਹਾ ਹੈ…',
    askMeasurementStart: 'ਬਲੱਡ ਪ੍ਰੈਸ਼ਰ (BP), ਨਬਜ਼ (pulse), ਤਾਪਮਾਨ ਜਾਂ ਸ਼ੂਗਰ ਬੋਲੋ ਜਾਂ ਟਾਈਪ ਕਰੋ।',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} ਓਵਰ ${dia} ਮਿਲੀਮੀਟਰ ਆਫ਼ ਮਰਕਰੀ (mmHg)। ਕੀ ਇਸਨੂੰ ${timeLabel || 'ਮੌਜੂਦਾ ਸਮੇਂ'} ਨਾਲ ਸੇਵ ਕਰਾਂ?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}। ਕੀ ਇਸਨੂੰ ${timeLabel || 'ਮੌਜੂਦਾ ਸਮੇਂ'} ਨਾਲ ਸੇਵ ਕਰਾਂ?`,
    askTempUnit: (val) => `ਤੁਸੀਂ ਤਾਪਮਾਨ ${val} ਦੱਸਿਆ। ਕੀ ਇਹ ਸੈਲਸੀਅਸ (°C) ਹੈ ਜਾਂ ਫਾਰਨਹਾਈਟ (°F)?`,
    askGlucoseUnit: (val) => `ਤੁਸੀਂ ਸ਼ੂਗਰ ${val} ਦੱਸੀ। ਯੂਨਿਟ mg/dL ਹੈ ਜਾਂ mmol/L?`,
    askBpMissingHalf: (knownLabel, knownVal) => `${knownLabel} ${knownVal} mmHg ਨੋਟ ਕੀਤਾ। ਦੂਜਾ BP ਨੰਬਰ ਕੀ ਹੈ?`,
    askMissingDigits: (typeName) => `${typeName} ਸੁਣਿਆ, ਪਰ ਸ਼ੋਰ ਵਿੱਚ ਨੰਬਰ ਸਾਫ਼ ਨਹੀਂ ਹੋਇਆ। ਕਿਰਪਾ ਕਰਕੇ ਅੰਕ ਦੱਸੋ।`,
    unclearSpeechFallbackHint: 'ਦੋ ਵਾਰ ਆਵਾਜ਼ ਸਾਫ਼ ਨਹੀਂ ਆਈ। ਦਬਾ ਕੇ ਰੱਖੋ ਅਤੇ ਬੋਲੋ, ਜਾਂ ਹੇਠਾਂ ਵੱਡੇ ਬਟਨ ਚੁਣੋ।',
    holdToSpeak: 'ਦਬਾ ਕੇ ਬੋਲੋ',
    saved: 'ਸੇਵ ਹੋ ਗਿਆ',
    cancelled: 'ਡਰਾਫਟ ਰੱਦ ਕੀਤਾ।',
    emptyHistory: 'ਹਾਲੇ ਕੋਈ ਮਾਪ ਸੇਵ ਨਹੀਂ ਹੈ।',
    confirmDeletePrompt: 'ਕੀ ਇਸ ਮਾਪ ਨੂੰ ਪੱਕੇ ਤੌਰ ਤੇ ਮਿਟਾਉਣਾ ਹੈ?',
    deleteBtn: 'ਮਿਟਾਉਣ ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ',
    measurementNames: { bp: 'ਬਲੱਡ ਪ੍ਰੈਸ਼ਰ (BP)', pulse: 'ਨਬਜ਼ (Pulse)', temperature: 'ਤਾਪਮਾਨ', glucose: 'ਬਲੱਡ ਸ਼ੂਗਰ' },
    unitSpoken: {
      mmHg: 'ਮਿਲੀਮੀਟਰ ਆਫ਼ ਮਰਕਰੀ (mmHg)',
      bpm: 'ਧੜਕਣ ਪ੍ਰਤੀ ਮਿੰਟ (bpm)',
      celsius: 'ਡਿਗਰੀ ਸੈਲਸੀਅਸ (°C)',
      fahrenheit: 'ਡਿਗਰੀ ਫਾਰਨਹਾਈਟ (°F)',
      mgdl: 'ਮਿਲੀਗ੍ਰਾਮ ਪ੍ਰਤੀ ਡੈਸੀਲੀਟਰ (mg/dL)',
      mmoll: 'ਮਿਲੀਮੋਲ ਪ੍ਰਤੀ ਲੀਟਰ (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: ਨਤੀਜਾ ${value} ${unit}। ਛਪੀ ਸੀਮਾ: ${range}।` : `${test}: ${value} ${unit}।`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'ta-IN': {
    chooseLanguageTitle: 'உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்',
    chooseLanguageHint: 'மொழியைத் தொடவும் அல்லது மைக்கை அழுத்தி மொழியின் பெயரைச் சொல்லவும்.',
    welcomePrompt: 'நான் ஒரு ஆவணத்தைப் படிக்கட்டுமா அல்லது ஒரு அளவீட்டைப் பதிவு செய்யட்டுமா?',
    readDocument: 'ஆவணத்தைப் படி',
    recordMeasurement: 'அளவீட்டைப் பதிவு செய்',
    history: 'வரலாறு',
    alignGuideHint: 'அச்சிடப்பட்ட வரியை வழிகாட்டி கோட்டிற்குள் வைத்து “இந்த வரியைப் படி” என்று சொல்லவும் அல்லது தொடவும்.',
    readThisLine: 'இந்த வரியைப் படி',
    upperOrLower: 'மேல் வரியா அல்லது கீழ் வரியா?',
    upper: 'மேல் வரி',
    lower: 'கீழ் வரி',
    thisOne: 'இதுதானா?',
    yesConfirm: 'ஆம், சேமி',
    noCancel: 'ரத்து செய்',
    rescan: 'மீண்டும் ஸ்கேன் செய்',
    justMyNumber: 'என் எண் மட்டும்',
    lineBelow: 'கீழே உள்ள வரி',
    whatDoesItMeasure: 'இந்தப் பரிசோதனை எதை அளவிடுகிறது?',
    repeatReading: 'மீண்டும் கேள்',
    stopSpeaking: 'நிறுத்து',
    useSampleDocument: 'மாதிரி ஆவணத்தைப் பயன்படுத்து',
    cameraDeniedInfo: 'கேமரா அனுமதி மறுக்கப்பட்டது. கீழே உள்ள மாதிரி ஆவணத்தைப் பயன்படுத்தலாம்.',
    micDeniedInfo: 'மைக் அனுமதி இல்லை. கீழே தட்டச்சு செய்யவும்.',
    printedCopyPrompt: 'இது கையெழுத்து போல் தெரிகிறது, துல்லியமாகப் படிக்க இயலாது. அச்சிடப்பட்ட நகலை ஸ்கேன் செய்யவும்.',
    glareHiddenDigit: (label) => `வெளிச்சத்தால் ${label || 'முடிவின்'} ஒரு எண் மறைந்துள்ளது. சற்று சாய்த்து மீண்டும் ஸ்கேன் செய்யவும்.`,
    unmatchedValuePrompt: (val) => `${val} என்ற எண் கிடைத்தது, ஆனால் பரிசோதனை பெயர் பொருந்தவில்லை. முழு வரியையும் ஸ்கேன் செய்யவும்.`,
    unclearRowPrompt: 'வழிகாட்டிக்குள் அச்சிடப்பட்ட வரி தெளிவாக இல்லை. மீண்டும் ஸ்கேன் செய்யவும்.',
    explainUnavailable: 'விளக்கம் இப்போது கிடைக்கவில்லை. தேர்ந்தெடுத்த வரி அப்படியே உள்ளது — மீண்டும் கேட்க தொடவும்.',
    privacyNotice: 'கேமரா படங்கள் போனிலேயே இருக்கும். குரல் அல்லது தேர்ந்தெடுத்த ஒரு வரி மட்டுமே HTTPS வழியாகச் செல்லும், சேமிக்கப்படாது.',
    sendingAudioBadge: 'குரல் பாதுகாப்பாக HTTPS வழியாக அனுப்பப்படுகிறது…',
    sendingSelectedTextBadge: 'தேர்ந்தெடுத்த வரி மொழிபெயர்ப்புக்காக அனுப்பப்படுகிறது…',
    sendingTermBadge: 'பரிசோதனை பெயர் எளிய விளக்கத்திற்காக அனுப்பப்படுகிறது…',
    askMeasurementStart: 'இரத்த அழுத்தம் (BP), நாடித் துடிப்பு (pulse), வெப்பநிலை அல்லது சர்க்கரை அளவைச் சொல்லவும்.',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} ஓவர் ${dia} மில்லிமீட்டர் ஆஃப் மெர்குரி (mmHg). ${timeLabel || 'தற்போதைய நேரத்துடன்'} சேமிக்கவா?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}. ${timeLabel || 'தற்போதைய நேரத்துடன்'} சேமிக்கவா?`,
    askTempUnit: (val) => `வெப்பநிலை ${val} என்றீர்கள். இது செல்சியஸா (°C) அல்லது ஃபாரன்ஹீட்டா (°F)?`,
    askGlucoseUnit: (val) => `சர்க்கரை அளவு ${val} என்றீர்கள். அலகு mg/dL ஆ அல்லது mmol/L ஆ?`,
    askBpMissingHalf: (knownLabel, knownVal) => `${knownLabel} ${knownVal} mmHg பதிவானது. மற்ற BP எண் என்ன?`,
    askMissingDigits: (typeName) => `${typeName} கேட்டது, ஆனால் எண் புரியவில்லை. எண்ணைச் சொல்லவும் அல்லது தொடவும்.`,
    unclearSpeechFallbackHint: 'இரண்டு முறை குரல் தெளிவாக இல்லை. அழுத்திப் பிடித்துப் பேசவும் அல்லது கீழே உள்ள பெரிய பொத்தானைத் தொடவும்.',
    holdToSpeak: 'அழுத்திப் பிடித்துப் பேசு',
    saved: 'சேமிக்கப்பட்டது',
    cancelled: 'வரைவு நீக்கப்பட்டது.',
    emptyHistory: 'இதுவரை எந்த அளவீடும் சேமிக்கப்படவில்லை.',
    confirmDeletePrompt: 'இந்த அளவீட்டை நிரந்தரமாக நீக்கவா?',
    deleteBtn: 'நீக்குவதை உறுதி செய்',
    measurementNames: { bp: 'இரத்த அழுத்தம் (BP)', pulse: 'நாடித் துடிப்பு (Pulse)', temperature: 'வெப்பநிலை', glucose: 'இரத்த சர்க்கரை' },
    unitSpoken: {
      mmHg: 'மில்லிமீட்டர் ஆஃப் மெர்குரி (mmHg)',
      bpm: 'துடிப்புகள் நிமிடத்திற்கு (bpm)',
      celsius: 'டிகிரி செல்சியஸ் (°C)',
      fahrenheit: 'டிகிரி ஃபாரன்ஹீட் (°F)',
      mgdl: 'மில்லிகிராம் பெர் டெசிலிட்டர் (mg/dL)',
      mmoll: 'மில்லிமோல் பெர் லிட்டர் (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: முடிவு ${value} ${unit}. அச்சிடப்பட்ட வரம்பு: ${range}.` : `${test}: ${value} ${unit}.`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
  'te-IN': {
    chooseLanguageTitle: 'మీ భాషను ఎంచుకోండి',
    chooseLanguageHint: 'భాషపై ట్యాప్ చేయండి లేదా మైక్ నొక్కి భాష పేరు చెప్పండి.',
    welcomePrompt: 'నేను పత్రాన్ని చదవమంటారా లేదా కొలతను నమోదు చేయమంటారా?',
    readDocument: 'పత్రం చదవండి',
    recordMeasurement: 'కొలత నమోదు చేయండి',
    history: 'చరిత్ర',
    alignGuideHint: 'ముద్రించిన వరుసను గైడ్ పట్టీలో ఉంచి “ఈ వరుస చదవండి” అని చెప్పండి లేదా ట్యాప్ చేయండి.',
    readThisLine: 'ఈ వరుస చదవండి',
    upperOrLower: 'పై వరుసా లేదా క్రింది వరుసా?',
    upper: 'పై వరుస',
    lower: 'క్రింది వరుస',
    thisOne: 'ఇదేనా?',
    yesConfirm: 'అవును, సేవ్ చేయండి',
    noCancel: 'రద్దు చేయండి',
    rescan: 'మళ్ళీ స్కాన్ చేయండి',
    justMyNumber: 'నా నంబర్ మాత్రమే',
    lineBelow: 'క్రింది వరుస',
    whatDoesItMeasure: 'ఈ పరీక్ష దేనిని కొలుస్తుంది?',
    repeatReading: 'మళ్ళీ వినండి',
    stopSpeaking: 'ఆపండి',
    useSampleDocument: 'నమూనా పత్రం వాడండి',
    cameraDeniedInfo: 'కెమెరా అనుమతి నిరాకరించబడింది. క్రింది నమూనా పత్రాన్ని వాడవచ్చు.',
    micDeniedInfo: 'మైక్ అనుమతి ఆఫ్‌లో ఉంది. క్రింద టైప్ చేయండి.',
    printedCopyPrompt: 'ఇది చేతిరాతలా కనిపిస్తోంది, ఖచ్చితంగా చదవడం సాధ్యం కాదు. దయచేసి ప్రింటెడ్ కాపీని స్కాన్ చేయండి.',
    glareHiddenDigit: (label) => `వెలుతురు మెరుపు వల్ల ${label || 'ఫలితంలోని'} ఒక అంకె కనిపించడం లేదు. కాగితాన్ని కొద్దిగా వంచి మళ్ళీ స్కాన్ చేయండి.`,
    unmatchedValuePrompt: (val) => `${val} సంఖ్య కనిపించింది కానీ పరీక్ష పేరు సరిపోలలేదు. పూర్తి వరుసను స్కాన్ చేయండి.`,
    unclearRowPrompt: 'గైడ్ లోపల ముద్రించిన వరుస స్పష్టంగా లేదు. మళ్ళీ స్కాన్ చేయండి.',
    explainUnavailable: 'వివరణ ప్రస్తుతం అందుబాటులో లేదు. ఎంచుకున్న వరుస అలాగే ఉంది — మళ్ళీ వినడానికి ట్యాప్ చేయండి.',
    privacyNotice: 'కెమెరా చిత్రాలు ఫోన్‌లోనే ఉంటాయి. వాయిస్ లేదా ఎంచుకున్న ఒక వరుస మాత్రమే HTTPS ద్వారా వెళ్తుంది మరియు నిల్వ చేయబడదు.',
    sendingAudioBadge: 'వాయిస్ సురక్షిత HTTPS ద్వారా పంపబడుతోంది…',
    sendingSelectedTextBadge: 'ఎంచుకున్న వరుస అనువాదం కోసం పంపబడుతోంది…',
    sendingTermBadge: 'పరీక్ష పేరు సులభ వివరణ కోసం పంపబడుతోంది…',
    askMeasurementStart: 'రక్తపోటు (BP), నాడి (pulse), ఉష్ణోగ్రత లేదా షుగర్ చెప్పండి లేదా టైప్ చేయండి.',
    confirmBpCurrent: (sys, dia, timeLabel) =>
      `${sys} ఓవర్ ${dia} మిల్లీమీటర్స్ ఆఫ్ మెర్క్యురీ (mmHg). ${timeLabel || 'ప్రస్తుత సమయంతో'} సేవ్ చేయమంటారా?`,
    confirmSingleCurrent: (typeName, val, unitSpoken, timeLabel) =>
      `${typeName}: ${val} ${unitSpoken}. ${timeLabel || 'ప్రస్తుత సమయంతో'} సేవ్ చేయమంటారా?`,
    askTempUnit: (val) => `ఉష్ణోగ్రత ${val} అన్నారు. అది సెల్సియస్ (°C) ఆ లేక ఫారెన్‌హీట్ (°F) ఆ?`,
    askGlucoseUnit: (val) => `షుగర్ ${val} అన్నారు. యూనిట్ mg/dL ఆ లేక mmol/L ఆ?`,
    askBpMissingHalf: (knownLabel, knownVal) => `${knownLabel} ${knownVal} mmHg నమోదైంది. రెండవ BP నంబర్ ఎంత?`,
    askMissingDigits: (typeName) => `${typeName} వినిపించింది, కానీ అంకెలు స్పష్టంగా లేవు. దయచేసి నంబర్ చెప్పండి.`,
    unclearSpeechFallbackHint: 'రెండుసార్లు మాట స్పష్టంగా లేదు. నొక్కి పట్టుకుని మాట్లాడండి లేదా క్రింది పెద్ద బటన్లు వాడండి.',
    holdToSpeak: 'నొక్కి పట్టుకుని మాట్లాడండి',
    saved: 'సేవ్ చేయబడింది',
    cancelled: 'డ్రాఫ్ట్ రద్దు చేయబడింది.',
    emptyHistory: 'ఇంకా ఏ కొలతలు సేవ్ చేయలేదు.',
    confirmDeletePrompt: 'ఈ కొలతను శాశ్వతంగా తొలగించాలా?',
    deleteBtn: 'తొలగింపు నిర్ధారించండి',
    measurementNames: { bp: 'రక్తపోటు (BP)', pulse: 'నాడి (Pulse)', temperature: 'ఉష్ణోగ్రత', glucose: 'బ్లడ్ షుగర్' },
    unitSpoken: {
      mmHg: 'మిల్లీమీటర్స్ ఆఫ్ మెర్క్యురీ (mmHg)',
      bpm: 'బీట్స్ పర్ మినిట్ (bpm)',
      celsius: 'డిగ్రీల సెల్సియస్ (°C)',
      fahrenheit: 'డిగ్రీల ఫారెన్‌హీట్ (°F)',
      mgdl: 'మిల్లీగ్రామ్స్ పర్ డెసిలీటర్ (mg/dL)',
      mmoll: 'మిల్లీమోల్స్ పర్ లీటర్ (mmol/L)',
    },
    labLineTemplate: (test, value, unit, range) =>
      range ? `${test}: ఫలితం ${value} ${unit}. ముద్రించిన పరిధి: ${range}.` : `${test}: ${value} ${unit}.`,
    justNumberTemplate: (value, unit) => `${value} ${unit}`,
  },
};

export function matchSpokenLanguageChoice(utterance: string): LanguageCode | null {
  const norm = utterance.trim().toLowerCase();
  if (!norm) return null;
  for (const lang of SUPPORTED_LANGUAGES) {
    if (lang.nativeName.toLowerCase() === norm || lang.englishName.toLowerCase() === norm) {
      return lang.code;
    }
    for (const alias of lang.spokenAliases) {
      if (norm.includes(alias.toLowerCase())) {
        return lang.code;
      }
    }
  }
  return null;
}

const PRESCRIPTION_PHRASE_TRANSLATIONS: Record<
  Exclude<LanguageCode, 'en-IN'>,
  Array<[RegExp, string]>
> = {
  'hi-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'भोजन के बाद दिन में दो बार 1 गोली'],
    [/\b1 tablet once daily in the morning\b/gi, 'सुबह दिन में एक बार 1 गोली'],
    [/\bafter food\b/gi, 'भोजन के बाद'],
    [/\bbefore food\b/gi, 'भोजन से पहले'],
    [/\btwice daily\b/gi, 'दिन में दो बार'],
    [/\bonce daily\b/gi, 'दिन में एक बार'],
    [/\bfor (\d+) days\b/gi, '$1 दिनों के लिए'],
    [/\b(\d+) days\b/gi, '$1 दिन'],
  ],
  'mr-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'जेवणानंतर दिवसातून दोन वेळा 1 गोळी'],
    [/\b1 tablet once daily in the morning\b/gi, 'सकाळी दिवसातून एकदा 1 गोळी'],
    [/\bafter food\b/gi, 'जेवणानंतर'],
    [/\bbefore food\b/gi, 'जेवणापूर्वी'],
    [/\btwice daily\b/gi, 'दिवसातून दोन वेळा'],
    [/\bonce daily\b/gi, 'दिवसातून एकदा'],
    [/\bfor (\d+) days\b/gi, '$1 दिवसांसाठी'],
    [/\b(\d+) days\b/gi, '$1 दिवस'],
  ],
  'bn-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'খাবারের পরে দিনে দুইবার 1 টি ট্যাবলেট'],
    [/\b1 tablet once daily in the morning\b/gi, 'সকালে দিনে একবার 1 টি ট্যাবলেট'],
    [/\b(\d+) days\b/gi, '$1 দিন'],
  ],
  'gu-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'જમ્યા પછી દિવસમાં બે વાર 1 ગોળી'],
    [/\b1 tablet once daily in the morning\b/gi, 'સવારે દિવસમાં એક વાર 1 ગોળી'],
    [/\b(\d+) days\b/gi, '$1 દિવસ'],
  ],
  'kn-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'ಊಟದ ನಂತರ ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ 1 ಮಾತ್ರೆ'],
    [/\b1 tablet once daily in the morning\b/gi, 'ಬೆಳಿಗ್ಗೆ ದಿನಕ್ಕೆ ಒಂದು ಬಾರಿ 1 ಮಾತ್ರೆ'],
    [/\b(\d+) days\b/gi, '$1 ದಿನಗಳು'],
  ],
  'ml-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'ഭക്ഷണത്തിന് ശേഷം ദിവസവും രണ്ട് നേരം 1 ഗുളിക'],
    [/\b1 tablet once daily in the morning\b/gi, 'രാവിലെ ദിവസവും ഒരു നേരം 1 ഗുളിക'],
    [/\b(\d+) days\b/gi, '$1 ദിവസം'],
  ],
  'od-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'ଖାଇବା ପରେ ଦିନକୁ ଦୁଇଥର 1 ଟି ବଟିକା'],
    [/\b1 tablet once daily in the morning\b/gi, 'ସକାଳେ ଦିନକୁ ଥରେ 1 ଟି ବଟିକା'],
    [/\b(\d+) days\b/gi, '$1 ଦିନ'],
  ],
  'pa-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'ਖਾਣੇ ਤੋਂ ਬਾਅਦ ਦਿਨ ਵਿੱਚ ਦੋ ਵਾਰ 1 ਗੋਲੀ'],
    [/\b1 tablet once daily in the morning\b/gi, 'ਸਵੇਰੇ ਦਿਨ ਵਿੱਚ ਇੱਕ ਵਾਰ 1 ਗੋਲੀ'],
    [/\b(\d+) days\b/gi, '$1 ਦਿਨ'],
  ],
  'ta-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'உணவுக்குப் பிறகு தினமும் இரண்டு முறை 1 மாத்திரை'],
    [/\b1 tablet once daily in the morning\b/gi, 'காலையில் தினமும் ஒரு முறை 1 மாத்திரை'],
    [/\b(\d+) days\b/gi, '$1 நாட்கள்'],
  ],
  'te-IN': [
    [/\b1 tablet twice daily after food\b/gi, 'భోజనం తర్వాత రోజుకు రెండుసార్లు 1 మాత్ర'],
    [/\b1 tablet once daily in the morning\b/gi, 'ఉదయం రోజుకు ఒకసారి 1 మాత్ర'],
    [/\b(\d+) days\b/gi, '$1 రోజులు'],
  ],
};

/**
 * Deterministic local structured formatter used ONLY when offline or when Sarvam cloud
 * key is unavailable; strictly preserves medicine names, strengths, decimals, units, and ranges.
 */
export function formatStructuredRowLocally(
  row: {
    kind: 'lab' | 'prescription' | 'medical_bill' | 'header' | 'generic';
    label: string;
    value?: string;
    unit?: string;
    range?: string;
    rawText: string;
  },
  lang: LanguageCode
): string {
  if (row.kind === 'medical_bill') return [row.label, row.value, row.unit].filter(Boolean).join(' ');
  const s = STRINGS[lang];
  if (lang === 'en-IN') {
    if (row.kind === 'lab' && row.value) {
      return s.labLineTemplate(row.label, row.value, row.unit || '', row.range || '');
    }
    return row.rawText;
  }

  if (row.kind === 'lab' && row.value) {
    return s.labLineTemplate(row.label, row.value, row.unit || '', row.range || '');
  }

  let text = row.rawText;
  for (const [rx, replacement] of PRESCRIPTION_PHRASE_TRANSLATIONS[lang]) {
    text = text.replace(rx, replacement);
  }
  return text;
}
