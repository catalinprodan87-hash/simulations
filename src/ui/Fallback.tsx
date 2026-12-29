import { Component, type ReactNode } from 'react';

/** Shows `instead` once anything inside it goes wrong, so the rest of the screen stays. */
export class Fallback extends Component<{ instead: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? this.props.instead : this.props.children;
  }
}
