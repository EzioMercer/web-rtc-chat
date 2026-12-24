import { Component, type ReactNode } from 'react';
import { failureOf } from '../../core/failure/failureOf.ts';
import type { Failure } from '../../core/failure/types.ts';

type Props = {
  children: ReactNode;
  // Shown instead once something in it can't be drawn. `retry` draws it again.
  fallback: (failure: Failure, retry: () => void) => ReactNode;
  // What is shown in it: once this changes (another chat), it is drawn again by itself.
  of?: unknown;
};

type State = {
  failure: Failure | null;
  of: unknown;
};

// Keeps an error while drawing to the part it happened in: without one, React takes the whole app off the screen. A
// class, as React has no other way to catch it.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failure: null, of: this.props.of };

  static getDerivedStateFromError(err: unknown): Partial<State> {
    return { failure: failureOf(err) };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.of === state.of ? null : { failure: null, of: props.of };
  }

  retry = () => this.setState({ failure: null });

  render() {
    return this.state.failure ? this.props.fallback(this.state.failure, this.retry) : this.props.children;
  }
}
