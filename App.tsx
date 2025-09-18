/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React from 'react';
import {SafeAreaView, StatusBar, View, StyleSheet} from 'react-native';
import ScannerScreen from './src/screens/ScannerScreen';
import {palette} from './src/theme';

function App(): React.JSX.Element {
  return (
    <View style={styles.root}>
      <StatusBar barStyle={'light-content'} backgroundColor={palette.bg} />
      <SafeAreaView style={styles.safe}>
        <ScannerScreen />
      </SafeAreaView>
    </View>
  );
}

export default App;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.bg },
  safe: { flex: 1 },
});
