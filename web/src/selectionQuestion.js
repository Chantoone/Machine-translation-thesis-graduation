export const SELECTION_QUESTION_KEY = 'studyspace-selection-question'

export function selectionQuestion(text, page, language) {
  const prompt = language === 'VI' ? `Hãy giải thích đoạn sau ở trang ${page}:` : `Explain this passage on page ${page}:`
  return `${prompt}\n“${text}”`.slice(0, 2000)
}
