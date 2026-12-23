import { render } from 'preact';
import { App } from './App';
import { useBackend } from './backend';

const start = () => render(<App />, document.getElementById('app')!);

// "npm run demo" shows the app in a normal browser, with a made-up café. It isn't part of real builds.
if (import.meta.env.MODE === 'demo') {
  void import('./demo').then(({ demo }) => {
    useBackend(demo);
    start();
  });
} else {
  start();
}
