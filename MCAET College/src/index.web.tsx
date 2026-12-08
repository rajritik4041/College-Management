/// <reference lib="dom" />
import { AppRegistry } from 'react-native';
import iconFont from 'react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf';
import App from '../App';
import appConfig from '../app.json';

const appName = appConfig.name;

// Inject MaterialCommunityIcons font for Web browser rendering
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.type = 'text/css';
  style.appendChild(
    document.createTextNode(
      `@font-face { src: url(${iconFont}); font-family: "MaterialCommunityIcons"; }`,
    ),
  );
  document.head.appendChild(style);
}

AppRegistry.registerComponent(appName, () => App);
AppRegistry.runApplication(appName, {
  initialProps: {},
  rootTag: document.getElementById('root') as any,
});
