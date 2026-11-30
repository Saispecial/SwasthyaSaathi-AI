import { matchSpokenLanguageChoice, type LanguageCode } from '../i18n/languages';
import { detectMeasurementType } from '../measurement/parser';

export type HighLevelCommand =
  | { type: 'switch_language'; lang: LanguageCode }
  | { type: 'stop_playback' }
  | { type: 'go_scan'; kind?: 'lab' | 'medical_bill' }
  | { type: 'go_measure'; initialUtterance?: string }
  | { type: 'go_history' }
  | { type: 'capture_line' }
  | { type: 'choose_upper' }
  | { type: 'choose_lower' }
  | { type: 'just_my_number' }
  | { type: 'line_below' }
  | { type: 'explain_term' }
  | { type: 'repeat_row' }
  | { type: 'rescan' }
  | { type: 'affirm' }
  | { type: 'negate_or_cancel' }
  | { type: 'delegate_to_measurement'; utterance: string }
  | { type: 'unrecognized'; utterance: string };

export function classifyUtteranceCommand(
  raw: string,
  currentScreen: 'onboarding' | 'home' | 'scan' | 'measure' | 'history'
): HighLevelCommand {
  const text = raw.trim();
  if (!text) return { type: 'unrecognized', utterance: '' };
  const lower = text.toLowerCase();

  // 1. Check explicit language switch (works on onboarding or mid-journey!)
  // Avoid confusing short words inside longer measurement sentences unless onboarding or explicit language name
  const matchedLang = matchSpokenLanguageChoice(text);
  if (matchedLang) {
    const wordCount = text.split(/\s+/).length;
    if (
      currentScreen === 'onboarding' ||
      wordCount <= 3 ||
      /\b(language|switch|speak\s+in|change\s+to|भाषा)\b/i.test(text)
    ) {
      return { type: 'switch_language', lang: matchedLang };
    }
  }

  // 2. Immediate stop playback command
  if (
    /^(?:stop|quiet|silence|थांबा|रोकें|रुको|থামুন|રોકો|ನಿಲ್ಲಿಸಿ|നിർത്തുക|ଅଟକାନ୍ତୁ|ਰੋਕੋ|நிறுத்து|ఆపండి)[.!]*$/i.test(
      text
    )
  ) {
    return { type: 'stop_playback' };
  }

  if (currentScreen === 'home') {
    if (/\b(?:scan|read)\s+(?:a |the |my )?(?:medical|pharmacy|medicine)\s+bill\b/i.test(text)) return { type: 'go_scan', kind: 'medical_bill' };
    if (/\b(?:scan|read)\s+(?:a |the |my )?lab report\b/i.test(text)) return { type: 'go_scan', kind: 'lab' };
    if (/\brecord\s+(?:a |my )?reading\b/i.test(text)) return { type: 'go_measure' };
  }

  // 3. Scan-specific intents when on scan screen
  if (currentScreen === 'scan') {
    if (
      /\b(?:read\s+this\s+line|capture|scan\s+now)\b/i.test(lower) ||
      /(?:यह पंक्ति पढ़ें|ही ओळ वाचा|এই লাইনটি পড়ুন|આ લીટી વાંચો|ಈ ಸಾಲನ್ನು ಓದಿ|ഈ വരി വായിക്കുക|ଏହି ଧାଡ଼ି ପଢ଼ନ୍ତୁ|ਇਹ ਲਾਈਨ ਪੜ੍ਹੋ|இந்த வரியைப் படி|ఈ వరుస చదవండి)/.test(
        text
      )
    ) {
      return { type: 'capture_line' };
    }

    if (
      /\b(?:repeat\s+(?:that|my|the)\s+number|just\s+my\s+number|only\s+(?:my\s+)?number|just\s+the\s+(?:value|result))\b/i.test(
        lower
      ) || (
        /\b(?:number|value|result)\b|संख्या|नंबर|నంబర్|నంబరు|విలువ/i.test(text) &&
        /दोहर|बताइ|सांग|বলুন|কহ|કહો|ಹೇಳಿ|പറയൂ|କୁହ|ਦੱਸੋ|சொல்ல|చెప్ప/i.test(text)
      ) ||
      /(?:सिर्फ मेरा नंबर|फक्त माझा आकडा|শুধু আমার নম্বর|ફક્ત મારો નંબર|ನನ್ನ ಸಂಖ್ಯೆ ಮಾತ್ರ|എന്റെ നമ്പർ മാത്രം|କେବଳ ମୋ ନମ୍ବର|ਸਿਰਫ਼ ਮੇਰਾ ਨੰਬਰ|என் எண் மட்டும்|నా నంబర్ మాత్రమే|నా నంబర్ చెప్పు|నా నంబరు చెప్పు|సంఖ్య మళ్లీ చెప్పు|విలువ మళ్ళీ చెప్పు)/.test(
        text
      )
    ) {
      return { type: 'just_my_number' };
    }

    if (
      /\b(?:line\s+below|next\s+line|row\s+below|below\s+line)\b/i.test(lower) ||
      /(?:नीचे वाली पंक्ति|खालची ओळ|নিচের লাইন|નીચેની લીટી|ಕೆಳಗಿನ ಸಾಲು|താഴത്തെ വരി|ତଳ ଧାଡ଼ି|ਹੇਠਲੀ ਲਾਈਨ|கீழே உள்ள வரி|క్రింది వరుస)/.test(
        text
      )
    ) {
      return { type: 'line_below' };
    }

    if (
      /\b(?:what\s+does\s+(?:that|this)\s+test\s+measure|what\s+is\s+(?:that|this)\s+(?:test|medicine)|explain)\b/i.test(
        lower
      ) ||
      /(?:क्या मापती|काय मोजते|কী মাপে|શું માપે|ಏನನ್ನು ಅಳೆಯುತ್ತದೆ|എന്താണ് അളക്കുന്നത്|କଣ ମାପିଥାଏ|ਕੀ ਮਾਪਦਾ|எதை அளவிடுகிறது|దేనిని కొలుస్తుంది|వివరించండి|వివరించు|అర్థం ఏమిటి|ఏమి కొలుస్తుంది)/.test(
        text
      )
    ) {
      return { type: 'explain_term' };
    }

    if (
      /^(?:upper|top|first|upper\s+one|ऊपर|ऊपर वाली|वरची|উপরেরটি|ઉપરની|ಮೇಲಿನದು|മുകളിലത്തേത്|ଉପର|ଉପର ଧାଡ଼ି|ਉੱਪਰ ਵਾਲੀ|மேல்|மேல் வரி|పై|పై వరుస)[.!]*$/i.test(
        text
      )
    ) {
      return { type: 'choose_upper' };
    }

    if (
      /^(?:lower|bottom|second|lower\s+one|नीचे|नीचे वाली|खालची|নিচেরটি|નીચેની|ಕೆಳಗಿನದು|താഴത്തേത്|ତଳ|ତଳ ଧାଡ଼ି|ਹੇਠਾਂ ਵਾਲੀ|கீழ்|கீழ் வரி|క్రింది|క్రింది వరుస)[.!]*$/i.test(
        text
      )
    ) {
      return { type: 'choose_lower' };
    }

    if (
      /\b(?:repeat|read\s+again|say\s+again)\b/i.test(lower) ||
      /(?:दोहराएँ|पुन्हा ऐका|আবার শুনুন|ફરી સાંભળો|ಮತ್ತೆ ಕೇಳಿ|വീണ്ടും കേൾക്കുക|ପୁଣି ଶୁଣନ୍ତୁ|ਦੁਬਾਰਾ ਸੁਣੋ|மீண்டும் கேள்|మళ్ళీ వినండి|మళ్లీ చెప్పు|మళ్ళీ చెప్పండి|మరోసారి చెప్పు)/.test(
        text
      )
    ) {
      return { type: 'repeat_row' };
    }

    if (
      /\b(?:rescan|scan\s+again|try\s+again)\b/i.test(lower) ||
      /(?:फिर से स्कैन|पुन्हा स्कॅन|আবার স্ক্যান|ફરી સ્કેન|ಮತ್ತೆ ಸ್ಕ್ಯಾನ್|വീണ്ടും സ്കാൻ|ପୁଣି ସ୍କାନ୍|ਦੁਬਾਰਾ ਸਕੈਨ|மீண்டும் ஸ்கேன்|మళ్ళీ స్కాన్)/.test(
        text
      )
    ) {
      return { type: 'rescan' };
    }

    if (/^(?:yes|yeah|yep|ok|this\s+one|हाँ|होय|হ্যাঁ|હા|ಹೌದು|അതെ|ହଁ|ਹਾਂ|ஆம்|అవును)[.!]*$/i.test(text)) {
      return { type: 'affirm' };
    }

    if (/^(?:no|nah|cancel|नहीं|नाही|না|નહીં|ಅಲ್ಲ|അല്ല|ନା|ਨਹੀਂ|இல்லை|కాదు)[.!]*$/i.test(text)) {
      return { type: 'negate_or_cancel' };
    }
  }

  // 4. Measurement screen delegates directly to the measurement state machine
  if (currentScreen === 'measure') {
    return { type: 'delegate_to_measurement', utterance: text };
  }

  // 5. Home / cross-screen navigation
  if (
    /\b(?:read\s+(?:a\s+)?document|read\s+report|read\s+(?:medical|pharmacy|medicine)\s+bill|scan\s+document)\b/i.test(
      lower
    ) ||
    /(?:दस्तावेज़ पढ़ें|कागदपत्र वाचा|নথি পড়ুন|દસ્તાવેજ વાંચો|ದಾಖಲೆ ಓದಿ|രേഖ വായിക്കുക|କାଗଜପତ୍ର ପଢ଼ନ୍ତୁ|ਦਸਤਾਵੇਜ਼ ਪੜ੍ਹੋ|ஆவணத்தைப் படி|పత్రం చదవండి)/.test(
      text
    )
  ) {
    return { type: 'go_scan' };
  }

  if (
    /\b(?:history|past\s+measurements|saved\s+readings)\b/i.test(lower) ||
    /(?:इतिहास|ইতিহাস|ઇતિહાસ|ಇತಿಹಾಸ|ചരിത്രം|ଇତିହାସ|ਇਤਿਹਾਸ|வரலாறு|చరిత్ర)/.test(text)
  ) {
    return { type: 'go_history' };
  }

  if (
    /\b(?:record\s+(?:a\s+)?measurement|log\s+measurement|save\s+reading)\b/i.test(lower) ||
    /(?:माप दर्ज|मोजमाप नोंदवा|পরিমাপ রেকর্ড|માપ નોંધો|ಅಳತೆ ದಾಖಲಿಸಿ|അളവ് രേഖപ്പെടുത്തുക|ମାପ ରେକର୍ଡ|ਮਾਪ ਦਰਜ|அளவீட்டைப் பதிவு|కొలత నమోదు)/.test(
      text
    )
  ) {
    return { type: 'go_measure' };
  }

  // If user speaks a measurement directly on Home (e.g. "My BP is one twenty over eighty" or "माझा pulse seventy-eight आहे")
  if (currentScreen === 'home' && detectMeasurementType(text)) {
    return { type: 'go_measure', initialUtterance: text };
  }

  return { type: 'unrecognized', utterance: text };
}
