import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { RootNavigator } from './src/navigation/RootNavigator';
import { useThemeStore } from './src/store/themeStore';
import { darkTheme, lightTheme } from './src/theme/theme';

const renderPaperIcon = (props: any) => <MaterialCommunityIcons {...props} />;

function App(): React.JSX.Element {
  const isDark = useThemeStore(s => s.isDark);
  const activeTheme = isDark ? darkTheme : lightTheme;

  return (
    <SafeAreaProvider>
      <PaperProvider theme={activeTheme} settings={{ icon: renderPaperIcon }}>
        <View style={[styles.root, { backgroundColor: activeTheme.colors.background }]}>
          <StatusBar barStyle="light-content" />
          <RootNavigator />
        </View>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

export default App;
