import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import * as ForgeReact from '@forge/react';
import {
  Box,
  Button,
  Heading,
  Inline,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Text,
} from '@forge/react';

// @forge/react exposes the reconciler as the module default in v12 and as a
// named export in earlier versions. Take whichever the installed version has:
// a missing one throws at module scope, which leaves the Jira panel on its
// loading skeleton with no resolver invocation.
const ForgeReconciler = ForgeReact.ForgeReconciler ?? ForgeReact.default;

const TONE = {
  success: 'success',
  warning: 'moved',
  removed: 'removed',
  danger: 'removed',
};

function RiskRow({ factor }) {
  return (
    <Box padding="space.100">
      <Stack space="space.050">
        <Inline spread="space-between" alignBlock="center">
          <Strong>{factor.label}</Strong>
          <Text>{`−${factor.penalty}`}</Text>
        </Inline>
        <Text size="small">{factor.detail}</Text>
        {factor.evidence.slice(0, 2).map((item) => (
          <Text key={`${factor.id}-${item.key}`} size="small" color="color.text.subtle">
            {`${item.key || item.title} — ${item.title}`}
          </Text>
        ))}
      </Stack>
    </Box>
  );
}

function ShipGatePanel() {
  const [state, setState] = useState({ status: 'loading' });

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const data = await invoke('getReadiness');
      setState({ status: 'ready', data });
    } catch (error) {
      const message = error && error.message ? error.message : 'Could not reach ShipGate.';
      setState({ status: 'error', message });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (state.status === 'loading') {
    return (
      <Box padding="space.200">
        <Spinner label="Reading release context" />
      </Box>
    );
  }

  if (state.status === 'error') {
    return (
      <Box padding="space.200">
        <SectionMessage appearance="error" title="ShipGate is unavailable">
          <Text>{state.message}</Text>
        </SectionMessage>
      </Box>
    );
  }

  const data = state.data;
  if (data.state === 'no-fix-version') {
    return (
      <Box padding="space.200">
        <SectionMessage appearance="info" title="No fix version on this issue">
          <Text>
            Add a fix version to measure release readiness, or ask the Ship Marshal agent
            for a project and version directly.
          </Text>
        </SectionMessage>
      </Box>
    );
  }

  if (data.state !== 'ok') {
    return (
      <Box padding="space.200">
        <Text>{`ShipGate could not read this issue (${data.state}).`}</Text>
      </Box>
    );
  }

  const { result } = data;
  const risks = result.factors.filter((factor) => factor.penalty > 0);

  return (
    <Box padding="space.200">
      <Stack space="space.150">
        <Inline spread="space-between" alignBlock="center">
          <Heading as="h3" size="small">{`${result.projectKey} ${result.fixVersion}`}</Heading>
          <Lozenge appearance={TONE[result.band.tone] || 'default'}>{result.band.label}</Lozenge>
        </Inline>

        <Inline alignBlock="center" space="space.100">
          <Strong>{`${result.score}/100`}</Strong>
          <Text size="small" color="color.text.subtle">
            {`${result.counts.open} open of ${result.counts.issues} issues`}
          </Text>
        </Inline>
        <ProgressBar value={Math.max(0.01, result.score / 100)} />

        <Text>{result.recommendation}</Text>

        {risks.length === 0 ? (
          <Text size="small">No risk factor is contributing right now.</Text>
        ) : (
          risks.slice(0, 3).map((factor) => <RiskRow key={factor.id} factor={factor} />)
        )}

        <Inline space="space.100">
          <Button appearance="subtle" onClick={load}>
            Refresh
          </Button>
        </Inline>
      </Stack>
    </Box>
  );
}

// UI Kit 2 (render: native) mounts the panel only through ForgeReconciler.
if (ForgeReconciler && typeof ForgeReconciler.render === 'function') {
  ForgeReconciler.render(
    <React.StrictMode>
      <ShipGatePanel />
    </React.StrictMode>
  );
} else {
  console.error('[shipgate] @forge/react did not provide ForgeReconciler');
}

export default ShipGatePanel;
