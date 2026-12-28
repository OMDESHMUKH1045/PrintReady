// Spots contradictory copy counts and vague page ranges without a model.
// Number words up to ten, in the spellings customers and Saaras commonly use.
const numberWords = {
  1: "one ek एक",
  2: "two do don दो दोन",
  3: "three teen तीन",
  4: "four char chaar चार",
  5: "five paanch panch pach पांच पाँच पाच",
  6: "six chhe chhah saha छह छः सहा",
  7: "seven saat सात",
  8: "eight aath आठ",
  9: "nine nau नौ नऊ",
  10: "ten das daha दस दहा",
};
const numbers = new Map(
  Object.entries(numberWords).flatMap(([n, words]) =>
    words.split(" ").map((word) => [word, +n]),
  ),
);
// \b ignores Devanagari letters and vowel signs, so mark word edges explicitly.
const edge = "[\\p{L}\\p{M}\\p{N}]";
const word = (pattern) => `(?<!${edge})(?:${pattern})(?!${edge})`;
const number = word("\\d{1,3}|" + [...numbers.keys()].join("|"));
const copyWord = word(
  "cop(?:y|ies|iya|iyan|iyaan|ya)|sets?|prat(?:i|iyan|iyaan)?|" +
    "कॉप(?:ी|ीज|ियां|ियाँ|्या)|प्रत(?:ी|ि|ियां|ियाँ)?|सेट्?स?",
);
const inkWord = "(?:(?:colou?r|b&w|full|complete|total|कलर|रंगीन|रंगीत)\\s+)?";
const copyCount = new RegExp(
  // "Page 2 copies 3" and "pages 1-3 copies 2" do not ask for 2 or 3 copies.
  `(?<!(?:pages?|पेज|पृष्ठ|पान)\\s*)(?<![\\d–-]\\s*)(?<!(?:please|you|to|just)\\s+(?=do\\s))` +
    `(?:(${number})\\s*(?:or|ya|kinva|या|किंवा)\\s*)?(${number})\\s*${inkWord}${copyWord}`,
  "gu",
);
const correction = new RegExp(
  word(
    "no(?=\\s*[,.!–-]|\\s+(?:wait|sorry|make|\\d))|not|sorry|actually|instead|" +
      "rather|wait|make it|change|nah(?:i|in)|nako|naahi|aivaji|bajaye?|jagah|" +
      "नहीं|नही|नको|नाही|सॉरी|माफ|ऐवजी|बजाय|जगह|बदल(?:ो|कर|ून|ा)?",
  ),
  "u",
);
const pageWord =
  "(?:pages|panne|pann[eo]n?|pane|paan[ea]n?|" +
  "पेज(?:ेस|ों|ांना)?|पन्न(?:े|ों)|पृष्ठ(?:े|ों|ांना)?|" +
  `पान(?:े|ं|ां${edge}*))`;
const few =
  "(?:few|some|several|kuch|kuchh|thode|kahi|कुछ|थोड़े|काही|थोडी)(?:\\s+of\\s+the)?";
const vaguePages = new RegExp(
  "(?<!" +
    edge +
    ")(?:" +
    [
      // "First few pages", "pehle kuch page", "पहिली काही पाने"
      `(?:(?:first|last|initial|final|pehl[ei]|aakhri|akhri|pahil[eiy]a?|shevatch[eiy]a?|पहल[ेी]|आखिरी|आख़िरी|अंतिम|पहिल(?:ी|े|्या)|शेवटच(?:ी|े|्या))\\s+)?${few}\\s+(?:${pageWord}|page)`,
      // "Shuru ke pages", "सुरुवातीची पाने"
      `(?:(?:shuru|shuruaat|aakhir|akhir|end|last|beech|bich)\\s+(?:ke|wale)|शुरू\\s+(?:के|वाले)|शुरुआत\\s+के|शुरुआती|आखिर\\s+के|आख़िर\\s+के|आखिरी\\s+के|बीच\\s+(?:के|वाले)|suruvatich[eiy]a?|सुरुवातीच(?:ी|े|्या)|मधल(?:ी|े|्या))\\s+(?:${few}\\s+)?(?:${pageWord}|page)`,
      // Only plurals: "the last page" and "first and last pages" are clear.
      "(?<!(?:first|1st)\\s*(?:and|&|aur)\\s*(?:the\\s+)?)(?:first|last|initial|starting|opening|beginning|middle|ending|final)\\s+pages",
      "(?:pahil[iy]a?|shevatch[iy]a?)\\s+(?:pages|pane)",
      `(?:पहिल(?:ी|्या)|शेवटच(?:ी|्या))\\s+(?:पाने|पानं|पानां${edge}*)`,
    ].join("|") +
    `)(?!${edge})`,
  "gu",
);
const pageAction = new RegExp(
  "colou?r|rangeen|rangit|b&w|black|gr[ae]y|remove|delete|skip|hata|kadh|rotate|" +
    "turn|print|fresh|new sheet|nay[ei]|कलर|रंगीन|रंगीत|ब्लैक|ब्लॅक|श्वेत|कृष्ण|हटा|" +
    "निकाल|काढ|घुमा|फिरव|प्रिंट|छाप|नई|नए|नवीन|नव्या",
  "u",
);
// Asks about contradictions the desk can recognise without a model. It must
// stay quiet when unsure, because a question stops the order from continuing.
export function clarify(text) {
  const order = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966)
    .replace(/black\s*(?:and|&|n)\s*white|\bb\s*[&/n]\s*w\b/g, "b&w");
  const value = (n) => numbers.get(n) ?? Number(n);
  const questions = [];
  let counts = [],
    end = 0;
  for (const match of order.matchAll(copyCount)) {
    // After a correction, only the last instruction counts.
    if (correction.test(order.slice(end, match.index))) counts = [];
    // "2 sets of 3 copies" multiplies. It does not contradict itself.
    if (/^\s*of\s*$/.test(order.slice(end, match.index)) && counts.length)
      return pagesQuestion(order, questions);
    counts.push(...match.slice(1).filter(Boolean).map(value));
    end = match.index + match[0].length;
  }
  counts = [...new Set(counts)];
  if (counts.length > 1 && !/^[^,.;\n।]*\binstead\b/.test(order.slice(end)))
    questions.push(
      `The order asks for ${counts.join(" and ")} copies. How many copies should the whole job have?`,
    );
  return pagesQuestion(order, questions);
}
function pagesQuestion(order, questions) {
  for (const match of order.matchAll(vaguePages)) {
    const before = order.slice(0, match.index),
      after = order.slice(match.index + match[0].length);
    const clause =
      before.split(/[,.;\n।]/).at(-1) + " " + after.split(/[,.;\n।]/)[0];
    if (
      !pageAction.test(clause) ||
      // "Some pages are in colour" describes the file.
      /^\s+(?:are|were|have|look|hain|हैं|आहेत)(?!\p{L})/u.test(after) ||
      // "The first pages of each file" is a clear rule.
      /^\s+(?:of|from|in)\s+(?:each|every|all|both)/.test(after) ||
      // "The first few pages in colour (1-3)" gives the numbers.
      /^[^\d.;\n।]{0,30}[(,:–-]\s*(?:i\.?e\.?,?|that is|matlab|yaani|यानी|म्हणजे)?\s*(?:pages?|पेज|पान)?\s*\d+(?:\s*(?:-|–|to|se|and|,)\s*\d+)*\s*(?:[),.]|$|pages?|in |tak)/u.test(
        after,
      )
    )
      continue;
    questions.push(
      `Which page numbers do you mean by “${match[0]}”? Add them to the order.`,
    );
    break;
  }
  return questions;
}
