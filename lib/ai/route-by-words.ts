import type { AppLocale } from "@/lib/i18n/config";
import type { AskAction } from "./actions";

/**
 * Word matching for when no live model is available. It covers the planned
 * questions in three languages and says so when it cannot place one.
 */
const MONTHS: readonly (readonly [RegExp, string])[] = [
  [/\bdec(ember)?\b|दिसंबर|दिसम्बर|डिसेंबर/, "2025-12"],
  [/\bjan(uary)?\b|जनवरी|जानेवारी/, "2026-01"],
  [/\bfeb(ruary)?\b|फ़?रवरी|फेब्रुवारी/, "2026-02"],
  [/\bmar(ch)?\b|मार्च/, "2026-03"],
  [/\bapr(il)?\b|अप्रैल|एप्रिल/, "2026-04"],
  [/\bmay\b(?! i)|मई|(^|\s)मे(\s|मध्ये|च)/, "2026-05"],
  [/\bjune?\b|जून/, "2026-06"],
  [/\bjuly?\b|जुलाई|जुलै/, "2026-07"],
  [/\baug(ust)?\b|अगस्त|ऑगस्ट/, "2026-08"],
  [/\bsep(t|tember)?\b|सितंबर|सप्टेंबर/, "2026-09"],
  [/\boct(ober)?\b|अक्टूबर|ऑक्टोबर/, "2026-10"],
  [/\bnov(ember)?\b|नवंबर|नोव्हेंबर/, "2026-11"],
];

const has = (text: string, pattern: RegExp) => pattern.test(text);

const MARATHI = /आहे|नाही|किती|कोण(?!से)|काय|माझ|मला|करू(?![ँं])|विक्री|कर्जदात|मध्ये|नंतर|पुराव|ग्राहकांन|उशीर|परवानगी नस|हप्त|घटल|मोठ्या|शिल्लक|राहील|येईल|पेक्षा|कसे|काढल|कव्हरेज|दाखव|जानेवारी|जुलै|दिस(ेल|ते)|हवे|लागेल|बँक|ळ/g;
const HINDI = /है|हैं|क्या|कितन|किसे|किस्त|क्यों|कौन|मुझे|मेर|बिक्री|कर(ूँ|ूं|ें)|में|दिखा|निकाला|बैंक|देख|के बाद|चाहिए|हुई|गिर|अनुमति|कैसे|रहेगा/g;

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

export function guessLanguage(question: string, screen: AppLocale): AppLocale {
  if (/[\u0900-\u097F]/.test(question)) {
    const marathi = count(question, MARATHI);
    const hindi = count(question, HINDI);
    if (marathi === hindi) {
      return screen === "en" ? "hi" : screen;
    }
    return marathi > hindi ? "mr" : "hi";
  }
  if (has(question.toLowerCase(), /\b(mala|majhe|majha|kiti|kay|ahe|aahe|konala|yene)\b/)) {
    return "mr";
  }
  if (has(question.toLowerCase(), /\b(mere|mera|mujhe|kitne|kitna|kyon|kyun|kya|hai|hain|paise|kisko|kaun)\b/)) {
    return "hi";
  }
  return "en";
}

export function routeByWords(question: string, previous?: AskAction): AskAction {
  const q = question.toLowerCase();
  const bill = question.match(/[A-Za-z]{2,5}\/\d{4}\/\d{3,5}/);
  if (bill) {
    return { name: "bill_detail", invoiceId: bill[0].toUpperCase() };
  }
  const months = MONTHS.filter(([pattern]) => pattern.test(q)).map(([, key]) => key);
  const [month] = months;
  const people = /buyer|customer|client|ग्राहक|खरीदार|खरेदीदार/;

  if (has(q, /should i (approve|lend|reject|decline)|(approve|reject|decline) (it|this|the)|मंज़?ूर|नामंजूर|change (the )?sharing|weather/)) {
    return { name: "unsupported" };
  }
  if (has(q, /how much do i (have to )?pay\??$|कितना भरना|किती भरायचे/)) {
    return { name: "clarify" };
  }
  if (has(q, /receipt|रसीद|पावती/)) {
    return { name: "bill_detail" };
  }
  if (
    has(q, people) &&
    has(q, /\bnames?\b|confirm|guess|who (is|are)|^is .*(biggest|largest|main|top) (buyer|customer|client)|नाम|नाव|अनुमान|अंदाज|सबसे बड़ा (ग्राहक|खरीदार)|मोठा (ग्राहक|खरेदीदार)/)
  ) {
    return { name: "buyer_risk", wantsNames: true };
  }
  if (has(q, /call first|call|follow.?up|chase|who owes|phone|फ़?ोन|किससे पैसा|कोणाकडून/)) {
    return { name: "who_to_call" };
  }
  if (has(q, /depend|concentrat|top (3|three)|biggest buyer|largest buyer|निर्भर|अवलंबून|देर|उशीर|उशिरा|\blate\b|buyer/)) {
    return { name: "buyer_risk" };
  }
  if (has(q, /proof|paper|document|missing|evidence|ask (the owner )?for|ask the owner|प्रमाण|कागज़?|कागदपत्र|पुराव/)) {
    return { name: "missing_evidence" };
  }
  if (has(q, /\bshar(e|ed|ing)\b|bank see|lender see|साझा|शेअर|बैंक क्या देख|बँकेला काय दिस/)) {
    return { name: "sharing_status" };
  }
  if (has(q, /sales?\b|revenue|bikri|vikri|बिक्री|विक्री|downtime|मशीन बंद|यंत्र बंद|after may|मई के बाद|मेनंतर/)) {
    if (has(q, /stable|steady|स्थिर/)) {
      return { name: "sales_year" };
    }
    if (month && months.length === 1 && !has(q, /why|fall|fell|drop|slow|dip|क्यों|कम|गिर|का घट|घटल|कमी|after|के बाद|नंतर/)) {
      return { name: "sales_month", month };
    }
    return { name: has(q, /year|12|साल|वर्ष/) ? "sales_year" : "sales_dip" };
  }
  if (has(q, /emi\b|instal|afford|monthly payment|new payment|machine|coverage|carry|positive|kist|hapta|किस्त|किश्त|हप्त|मशीन|कवरेज|कव्हरेज|धनात्मक|शिल्लक|दर महिन्याला|हर महीने/)) {
    return { name: "loan_payment" };
  }
  if (has(q, /debt|loan|borrow|supplier|already owe|cash|bank balance|karz|कर्ज|ऋण|नकद|रोख|सप्लायर|पुरवठादार/)) {
    return { name: "debt_and_cash" };
  }
  if (has(q, /pending|open|outstanding|unpaid|owe|older|collect|dues|baki|बकाया|बाकी|येणे|थकीत|आना/)) {
    return { name: "unpaid_bills" };
  }
  if (month && (!previous || previous.name.startsWith("sales"))) {
    return { name: "sales_month", month };
  }
  return { name: "unsupported" };
}
