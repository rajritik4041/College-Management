import React from 'react';
import { StatusBar } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { RootNavigator } from './src/navigation/RootNavigator';
import { useThemeStore } from './src/store/themeStore';
import { darkTheme, lightTheme } from './src/theme/theme';

const renderPaperIcon = (props: any) => <MaterialCommunityIcons {...props} />;

function App(): React.JSX.Element {
  const isDark = useThemeStore(s => s.isDark);

  return (
    <SafeAreaProvider>
      <PaperProvider
        theme={isDark ? darkTheme : lightTheme}
        settings={{ icon: renderPaperIcon }}>
        <StatusBar barStyle="light-content" />
        <RootNavigator />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

export default App;
