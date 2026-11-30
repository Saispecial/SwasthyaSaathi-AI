import { normalizeIndicNumeralsToAscii } from '../ocr/numericVerifier';

export type MeasurementType = 'bp' | 'pulse' | 'temperature' | 'glucose';
export type MeasurementUnit = 'mmHg' | 'bpm' | '°C' | '°F' | 'mg/dL' | 'mmol/L';

export interface ParsedMeasurementIntent {
  kind:
    | 'measurement_input'
    | 'confirm'
    | 'cancel'
    | 'assistant_echo_ignored'
    | 'unclear';
  measurementType?: MeasurementType;
  systolic?: number;
  diastolic?: number;
  singleValue?: number;
  partialBpTarget?: 'upper' | 'lower';
  unit?: MeasurementUnit;
  timeDescription?: string;
  isCorrection?: boolean;
}

const ONES: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

/**
 * Converts English number words (including colloquial medical readings like
 * "one twenty" -> 120, "seventy-eight" -> 78, "ninety eight point six" -> 98.6)
 * and Indic numerals into ASCII digit strings.
 */
export function normalizeSpokenNumbers(raw: string): string {
  let s = normalizeIndicNumeralsToAscii(raw);
  // Replace hyphens between number words: "seventy-eight" -> "seventy eight"
  s = s.replace(/([a-zA-Z]+)-([a-zA-Z]+)/g, '$1 $2');

  const tokens = s.split(/(\s+)/);
  const out: string[] = [];

  // Extract word-only indices to parse multi-word numbers cleanly
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (/^\s+$/.test(tok)) {
      out.push(tok);
      i++;
      continue;
    }

    const cleanWord = tok.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '').toLowerCase();
    const prefixPunct = tok.slice(0, tok.toLowerCase().indexOf(cleanWord));
    const suffixPunct =
      cleanWord.length > 0
        ? tok.slice(tok.toLowerCase().indexOf(cleanWord) + cleanWord.length)
        : '';

    const parsedSeq = consumeSpokenNumberSequence(tokens, i);
    if (parsedSeq) {
      out.push(`${prefixPunct}${parsedSeq.valueStr}${ parsedSeq.trailingPunct || suffixPunct }`);
      i = parsedSeq.nextIndex;
      continue;
    }

    out.push(tok);
    i++;
  }

  return out.join('');
}

function consumeSpokenNumberSequence(
  tokens: string[],
  startIdx: number
): { valueStr: string; nextIndex: number; trailingPunct: string } | null {
  // Collect contiguous number words separated by whitespace
  const wordEntries: Array<{ word: string; tokenIdx: number; trailingPunct: string }> = [];
  let idx = startIdx;

  while (idx < tokens.length) {
    const rawTok = tokens[idx];
    if (/^\s+$/.test(rawTok)) {
      idx++;
      continue;
    }
    const m = rawTok.match(/^([a-zA-Z]+)([^a-zA-Z0-9]*)$/);
    if (!m) break;
    const w = m[1].toLowerCase();
    const punct = m[2] || '';
    if (
      w in ONES ||
      w in TENS ||
      w === 'hundred' ||
      w === 'and' ||
      w === 'point'
    ) {
      // Only treat 'and' as part of number if preceded by 'hundred'
      if (
        w === 'and' &&
        (wordEntries.length === 0 || wordEntries[wordEntries.length - 1].word !== 'hundred')
      ) {
        break;
      }
      wordEntries.push({ word: w, tokenIdx: idx, trailingPunct: punct });
      idx++;
      // Stop sequence if trailing sentence punctuation like '.' or ',' ended the number
      if (punct && /[.,;!?]/.test(punct)) {
        break;
      }
    } else {
      break;
    }
  }

  if (wordEntries.length === 0) return null;
  // Don't consume lone 'and' or 'point'
  if (
    wordEntries.length === 1 &&
    (wordEntries[0].word === 'and' || wordEntries[0].word === 'point')
  ) {
    return null;
  }

  const words = wordEntries.map((e) => e.word);
  const pointIdx = words.indexOf('point');
  const intWords = pointIdx >= 0 ? words.slice(0, pointIdx) : words;
  const fracWords = pointIdx >= 0 ? words.slice(pointIdx + 1) : [];

  const intVal = evalSpokenIntegerWords(intWords);
  if (intVal === null) return null;

  let valueStr = String(intVal);
  if (pointIdx >= 0 && fracWords.length > 0) {
    const fracDigits: string[] = [];
    for (const fw of fracWords) {
      if (fw in ONES && ONES[fw] <= 9) {
        fracDigits.push(String(ONES[fw]));
      } else if (fw in TENS) {
        fracDigits.push(String(TENS[fw]));
      } else {
        break;
      }
    }
    if (fracDigits.length > 0) {
      valueStr = `${intVal}.${fracDigits.join('')}`;
    }
  }

  const lastEntry = wordEntries[wordEntries.length - 1];
  return {
    valueStr,
    nextIndex: lastEntry.tokenIdx + 1,
    trailingPunct: lastEntry.trailingPunct,
  };
}

function evalSpokenIntegerWords(words: string[]): number | null {
  const filtered = words.filter((w) => w !== 'and');
  if (filtered.length === 0) return null;

  // Colloquial medical 3-digit shorthand: "one twenty" -> 120, "one thirty five" -> 135, "two ten" -> 210
  if (
    filtered.length >= 2 &&
    (filtered[0] === 'one' || filtered[0] === 'two') &&
    (filtered[1] in TENS || (filtered[1] in ONES && ONES[filtered[1]] >= 10))
  ) {
    const hundreds = ONES[filtered[0]] * 100;
    if (filtered[1] in TENS) {
      const tens = TENS[filtered[1]];
      const unit =
        filtered.length === 3 && filtered[2] in ONES && ONES[filtered[2]] < 10
          ? ONES[filtered[2]]
          : filtered.length === 2
            ? 0
            : null;
      if (unit !== null) return hundreds + tens + unit;
    } else if (filtered.length === 2) {
      return hundreds + ONES[filtered[1]];
    }
  }

  let total = 0;
  let current = 0;
  for (const w of filtered) {
    if (w in ONES) {
      current += ONES[w];
    } else if (w in TENS) {
      current += TENS[w];
    } else if (w === 'hundred') {
      current = (current === 0 ? 1 : current) * 100;
    } else {
      return null;
    }
  }
  return total + current;
}

const ECHO_PHRASES_REGEX =
  /(?:\bsave it\b\s*\?|\bsave it with the current time\b|\bmillimetres of mercury\.\s*save\b|आत्ताच्या वेळेसह जतन करू का|अभी के समय के साथ सेव करें|সেভ করব\?|સેવ કરું\?|ಉಳಿಸಲೇ\?|സേവ് ചെയ്യട്ടേ\?|ସେଭ୍ କରିବି କି|ਸੇਵ ਕਰਾਂ\?|சேமிக்கவா\?|సేవ్ చేయమంటారా)/i;

const AFFIRMATIVE_REGEX =
  /^(?:yes|yeah|yep|yup|sure|ok|okay|confirm|save|yes\s+save|save\s+now|please\s+save|हाँ|हां|जी|सेव\s*करें|सेव|होय|हो|जतन\s*करा|হ্যাঁ|সেভ|હા|ಹೌದು|അതെ|ହଁ|ਹਾਂ|ஆம்|అవును)[.!]*$/i;

const CANCEL_REGEX =
  /\b(?:cancel|discard|stop\s+recording|never\s*mind|don't\s+save|do\s+not\s+save|रद्द|नको|বাতিল|રદ|ರದ್ದು|റദ്ദാക്കുക|ବାତିଲ୍|ਰੱਦ|ரத்து|రద్దు)\b/i;

const CORRECTION_CUE_REGEX =
  /\b(?:no|nah|sorry|wait|actually|instead|change|make\s+it|was|नाही|नहीं|না|નહીં|ಅಲ್ಲ|അല്ല|ନା|ਨਹੀਂ|இல்லை|కాదు)\b/i;

const LOWER_BP_CUE_REGEX =
  /\b(?:lower|bottom|second|diastolic|खालचा|खालची|नीचे|निचला|নিচের|નીચેનો|ಕೆಳಗಿನ|താഴത്തെ|ତଳ|ਹੇਠਲਾ|கீழ்|క్రింది)\b/i;

const UPPER_BP_CUE_REGEX =
  /\b(?:upper|top|first|systolic|वरचा|वरची|ऊपर|ऊपरी|উপরের|ઉપરનો|ಮೇಲಿನ|മുകളിലത്തെ|ଉପର|ਉੱਪਰਲਾ|மேல்|పై)\b/i;

export function detectMeasurementType(raw: string): MeasurementType | undefined {
  const s = raw.toLowerCase();
  if (
    /\b(?:bp|b\.p\.|blood\s*pressure|systolic|diastolic)\b/i.test(s) ||
    /(?:रक्तचाप|बीपी|रक्तदाब|রক্তচাপ|બ્લડ\s*પ્રેશર|ರಕ್ತದೊತ್ತಡ|രക്തസമ്മർദ്ദം|ରକ୍ତଚାପ|ਬਲੱਡ\s*ਪ੍ਰੈਸ਼ਰ|இரத்த\s*அழுத்தம்|రక్తపోటు)/.test(
      raw
    )
  ) {
    return 'bp';
  }
  if (
    /\b(?:pulse|heart\s*rate|heartbeat|bpm)\b/i.test(s) ||
    /(?:नब्ज़|नब्ज|धड़कन|नाडी|ठोके|পালস|নাড়ি|નાડી|ನಾಡಿ|പൾസ്|നാഡി|ନାଡ଼ି|ਨਬਜ਼|நாடி|నాడి)/.test(raw)
  ) {
    return 'pulse';
  }
  if (
    /\b(?:temp|temperature|fever|celsius|fahrenheit)\b/i.test(s) ||
    /(?:°c|°f)/i.test(s) ||
    /(?:तापमान|बुखार|तपमान|তাপমাত্রা|ज्वर|તાપમાન|ತಾಪಮಾನ|താപനില|ତାପମାତ୍ରା|ਤਾਪਮਾਨ|வெப்பநிலை|ఉష్ణోగ్రత)/.test(
      raw
    )
  ) {
    return 'temperature';
  }
  if (
    /\b(?:glucose|sugar|blood\s*sugar|fasting\s*sugar|mg\/dl|mmol\/l)\b/i.test(s) ||
    /(?:शुगर|साखर|সুগার|સુગર|ಶುಗರ್|ಸಕ್ಕರೆ|ഷുഗർ|ସୁଗାର|ਸ਼ੂਗਰ|சர்க்கரை|షుగర్)/.test(raw)
  ) {
    return 'glucose';
  }
  return undefined;
}

export function detectExplicitUnit(raw: string): MeasurementUnit | undefined {
  const s = raw.toLowerCase();
  if (/\b(?:mmhg|millimet(?:er|re)s?\s+of\s+mercury)\b/i.test(s)) return 'mmHg';
  if (/\b(?:bpm|beats?\s+per\s+minute)\b/i.test(s)) return 'bpm';
  if (
    /(?:°\s*c\b|\bcelsius\b|\bcentigrade\b|सेल्सियस|सेल्सिअस|সেলসিয়াস|સેલ્સિયસ|ಸೆಲ್ಸಿಯಸ್|സെൽഷ്യസ്|ସେଲସିୟସ୍|ਸੈਲਸੀਅਸ|செல்சியஸ்|సెల్సియస్)/i.test(
      raw
    )
  ) {
    return '°C';
  }
  if (
    /(?:°\s*f\b|\bfahrenheit\b|फ़ारेनहाइट|फॅरेनहाइट|ফারেনহাইট|ફેરનહીટ|ಫ್ಯಾರನ್|ഫാരൻഹീറ്റ്|ଫାରେନହାଇଟ୍|ਫਾਰਨਹਾਈਟ|ஃபாரன்ஹீட்|ఫారెన్)/i.test(
      raw
    )
  ) {
    return '°F';
  }
  if (/\bmg\s*\/?\s*dl\b/i.test(s) || /milligrams?\s+per\s+decilit/i.test(s)) return 'mg/dL';
  if (/\bmmol\s*\/?\s*l\b/i.test(s) || /millimoles?\s+per\s+lit/i.test(s)) return 'mmol/L';
  return undefined;
}

export function extractTimePhrase(raw: string): string | undefined {
  const m = raw.match(
    /\b(?:at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|this\s+morning|this\s+evening|last\s+night|after\s+breakfast|before\s+breakfast)\b/i
  );
  return m ? m[0].trim() : undefined;
}

/**
 * Parses spoken or typed measurement utterances across English, Indic scripts, and code-mixed speech.
 * Also guards against the assistant's own spoken "Save it?" prompt self-triggering confirmation.
 */
export function parseMeasurementUtterance(
  rawUtterance: string,
  lastAssistantPrompt?: string
): ParsedMeasurementIntent {
  const trimmed = rawUtterance.trim();
  if (!trimmed) {
    return { kind: 'unclear' };
  }

  // Anti-self-triggering guard: reject assistant's own prompt ("Save it?", "120 over 80... Save it with the current time?")
  if (ECHO_PHRASES_REGEX.test(trimmed)) {
    return { kind: 'assistant_echo_ignored' };
  }
  if (
    lastAssistantPrompt &&
    trimmed.length >= 10 &&
    lastAssistantPrompt.toLowerCase().includes(trimmed.toLowerCase()) &&
    trimmed.includes('?')
  ) {
    return { kind: 'assistant_echo_ignored' };
  }

  if (CANCEL_REGEX.test(trimmed)) {
    return { kind: 'cancel' };
  }

  if (AFFIRMATIVE_REGEX.test(trimmed)) {
    return { kind: 'confirm' };
  }

  const normalized = normalizeSpokenNumbers(trimmed);
  const explicitType = detectMeasurementType(normalized);
  const explicitUnit = detectExplicitUnit(normalized);
  const timeDescription = extractTimePhrase(trimmed);
  const isCorrection = CORRECTION_CUE_REGEX.test(trimmed);

  // Strip time tokens from number extraction so "8 am" isn't confused with BP/pulse
  const textWithoutTime = timeDescription ? normalized.replace(timeDescription, ' ') : normalized;

  // Check BP pair pattern first: "120 over 80", "120 / 80", "120 by 80", "120 बटा 80", "120 वर 80"
  const bpPairMatch = textWithoutTime.match(
    /(\d{2,3})\s*(?:\/|over|by|बटा|वर|বাই|ઓવર|ಓವರ್|ഓവർ|ଓଭର|ਓਵਰ|ஓவர்|ఓవర్)\s*(\d{2,3})/i
  );
  if (bpPairMatch) {
    return {
      kind: 'measurement_input',
      measurementType: 'bp',
      systolic: Number(bpPairMatch[1]),
      diastolic: Number(bpPairMatch[2]),
      unit: 'mmHg',
      timeDescription,
      isCorrection,
    };
  }

  // Extract standalone numbers
  const nums = (textWithoutTime.match(/\d+(?:\.\d+)?/g) || []).map(Number);

  const partialBpTarget: 'upper' | 'lower' | undefined = LOWER_BP_CUE_REGEX.test(trimmed)
    ? 'lower'
    : UPPER_BP_CUE_REGEX.test(trimmed)
      ? 'upper'
      : undefined;

  if (nums.length >= 1) {
    const inferredType: MeasurementType | undefined =
      explicitType ||
      (explicitUnit === 'mmHg'
        ? 'bp'
        : explicitUnit === 'bpm'
          ? 'pulse'
          : explicitUnit === '°C' || explicitUnit === '°F'
            ? 'temperature'
            : explicitUnit === 'mg/dL' || explicitUnit === 'mmol/L'
              ? 'glucose'
              : undefined);

    // If two numbers were given with explicit BP type (e.g. "BP 120 80")
    if (inferredType === 'bp' && nums.length >= 2 && !partialBpTarget) {
      return {
        kind: 'measurement_input',
        measurementType: 'bp',
        systolic: nums[0],
        diastolic: nums[1],
        unit: 'mmHg',
        timeDescription,
        isCorrection,
      };
    }

    return {
      kind: 'measurement_input',
      measurementType: inferredType,
      singleValue: nums[0],
      partialBpTarget,
      unit:
        explicitUnit ||
        (inferredType === 'bp' ? 'mmHg' : inferredType === 'pulse' ? 'bpm' : undefined),
      timeDescription,
      isCorrection: isCorrection || Boolean(partialBpTarget),
    };
  }

  // Unit-only answer to a follow-up question (e.g., "Celsius", "Fahrenheit", "mg/dL", "mmol/L")
  if (explicitUnit) {
    return {
      kind: 'measurement_input',
      measurementType: explicitType,
      unit: explicitUnit,
      isCorrection,
    };
  }

  // Type mentioned, but chatter/noise masked the digits! (e.g. "माझा pulse ...")
  if (explicitType) {
    return {
      kind: 'measurement_input',
      measurementType: explicitType,
      unit: explicitType === 'bp' ? 'mmHg' : explicitType === 'pulse' ? 'bpm' : undefined,
    };
  }

  return { kind: 'unclear' };
}
