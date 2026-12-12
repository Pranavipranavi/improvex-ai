export function processQuestionnaireAnswers(answers) {
  const sectionTotals = {};
  const sectionCounts = {};
  let totalScore = 0;
  let scoreCount = 0;

  for (const ans of answers) {
    if (typeof ans.score === 'number' && !Number.isNaN(ans.score)) {
      sectionTotals[ans.section] = (sectionTotals[ans.section] || 0) + ans.score;
      sectionCounts[ans.section] = (sectionCounts[ans.section] || 0) + 1;
      totalScore += ans.score;
      scoreCount += 1;
    }
  }

  const sectionScores = {};
  for (const section of Object.keys(sectionTotals)) {
    sectionScores[section] = Number((sectionTotals[section] / sectionCounts[section]).toFixed(2));
  }

  const overallScore = scoreCount > 0 ? Number((totalScore / scoreCount).toFixed(2)) : 0;

  const weakSections = Object.entries(sectionScores)
    .filter(([, avg]) => avg <= 2.8)
    .sort((a, b) => a[1] - b[1])
    .map(([section, avg]) => ({ section, averageScore: avg }));

  return {
    sectionScores,
    overallScore,
    weakSections,
  };
}
