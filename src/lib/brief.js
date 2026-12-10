/** Render a readiness result the way an agent should speak it: numbers first,
 * evidence second, no adjectives that the data does not support. */

const BAR = (score) => {
  const filled = Math.round(score / 10);
  return '█'.repeat(filled) + '░'.repeat(10 - filled);
};

export function formatBrief(result, { decision, rationale } = {}) {
  const lines = [];
  lines.push(`## ShipGate — ${result.projectKey} ${result.fixVersion}`);
  lines.push('');
  lines.push(`**Confidence: ${result.score}/100 — ${result.band.label}**  \`${BAR(result.score)}\``);
  lines.push('');
  lines.push(
    `Release contents: ${result.counts.issues} issue(s), ${result.counts.open} still open` +
      (result.freezeDate ? ` · scope frozen ${result.freezeDate}` : ' · no freeze date supplied')
  );
  lines.push('');

  if (result.topRisks.length === 0) {
    lines.push('No risk factor is contributing. Every measured signal is clean.');
  } else {
    lines.push('| Risk | Cost | What it is |');
    lines.push('| --- | ---: | --- |');
    for (const factor of result.factors) {
      if (factor.penalty === 0) continue;
      lines.push(`| ${factor.label} | −${factor.penalty} | ${factor.detail} |`);
    }
    lines.push('');
    lines.push('**Top risks with evidence**');
    for (const factor of result.topRisks) {
      lines.push(`- **${factor.label}** (−${factor.penalty})`);
      if (factor.evidence.length === 0) {
        lines.push(`  - ${factor.detail}`);
      }
      for (const item of factor.evidence) {
        const link = item.url ? `[${item.key || item.title}](${item.url})` : item.key || item.title;
        lines.push(`  - ${link} — ${item.title} (${item.why})`);
      }
    }
  }

  lines.push('');
  lines.push(`**Recommendation:** ${result.recommendation}`);
  if (decision) {
    lines.push('');
    lines.push(`**Decision:** ${decision}${rationale ? ` — ${rationale}` : ''}`);
  }
  lines.push('');
  lines.push(
    `_Deterministic score: 100 minus the weighted factors above. Captured ${result.generatedAt}._`
  );
  return lines.join('\n');
}

export function formatExplain(result, factorId) {
  const factor = result.factors.find((item) => item.id === factorId);
  if (!factor) {
    return `Unknown factor "${factorId}". Available: ${result.factors.map((f) => f.id).join(', ')}.`;
  }
  const lines = [
    `### ${factor.label} — penalty ${factor.penalty} (max ${factor.weight})`,
    '',
    factor.detail,
  ];
  if (factor.evidence.length === 0) {
    lines.push('', 'No evidence items: this factor is not contributing to the score.');
  } else {
    lines.push('', 'Evidence:');
    for (const item of factor.evidence) {
      const link = item.url ? `[${item.key || item.title}](${item.url})` : item.key || item.title;
      lines.push(`- ${link} — ${item.title} · ${item.why}`);
    }
  }
  lines.push(
    '',
    `Removing this factor would raise the score by at most ${factor.penalty} point(s), to ${Math.min(
      100,
      result.score + factor.penalty
    )}.`
  );
  return lines.join('\n');
}
