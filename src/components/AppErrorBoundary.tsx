import { Component, type ErrorInfo, type ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Notice } from '@/components/Ui';
import { colors, ui } from '@/constants/theme';
import { StyleSheet, Text, View } from 'react-native';

type Props = { children: ReactNode };
type State = { error: Error | null };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (__DEV__) console.error('LaporKeun render error', error, info.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <SafeAreaView style={ui.screen}>
        <View style={styles.container}>
          <Text style={styles.mark}>!</Text>
          <Text style={ui.title}>Layar belum dapat ditampilkan</Text>
          <Notice error>
            Terjadi gangguan sementara. Data lokal tetap dipertahankan.
          </Notice>
          <Button title="Coba tampilkan lagi" onPress={this.reset} />
        </View>
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    gap: 16,
    padding: 24,
  },
  mark: {
    width: 54,
    height: 54,
    borderRadius: 18,
    textAlign: 'center',
    textAlignVertical: 'center',
    backgroundColor: colors.redSoft,
    color: colors.red,
    fontSize: 32,
    fontWeight: '900',
  },
});
