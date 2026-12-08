const path = require('path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');

const appDirectory = __dirname;

const babelLoaderConfig = {
  test: /\.(js|jsx|ts|tsx)$/,
  include: [
    path.resolve(appDirectory, 'App.tsx'),
    path.resolve(appDirectory, 'src'),
    path.resolve(appDirectory, 'node_modules/react-native-vector-icons'),
    path.resolve(appDirectory, 'node_modules/react-native-paper'),
    path.resolve(appDirectory, 'node_modules/react-native-safe-area-context'),
    path.resolve(appDirectory, 'node_modules/@react-navigation'),
  ],
  use: {
    loader: 'babel-loader',
    options: {
      cacheDirectory: false,
      presets: ['@react-native/babel-preset'],
    },
  },
};

module.exports = (_env, argv) => {
  const isProd = argv && argv.mode === 'production';

  return {
    entry: path.resolve(appDirectory, 'src/index.web.tsx'),
    output: {
      filename: 'bundle.[contenthash].js',
      path: path.resolve(appDirectory, 'dist'),
      publicPath: '/',
      clean: true,
    },
    resolve: {
      extensions: [
        '.web.tsx',
        '.web.ts',
        '.web.jsx',
        '.web.js',
        '.tsx',
        '.ts',
        '.jsx',
        '.js',
        '.json',
      ],
      alias: {
        'react-native$': 'react-native-web',
        'react-native-vector-icons/MaterialCommunityIcons': path.resolve(
          appDirectory,
          'node_modules/react-native-vector-icons/dist/MaterialCommunityIcons.js',
        ),
        '@react-native-vector-icons/material-design-icons': false,
        '@expo/vector-icons/MaterialCommunityIcons': false,
      },
    },
    performance: {
      hints: false,
    },
    module: {
      rules: [
        babelLoaderConfig,
        {
          test: /\.ttf$/,
          type: 'asset/resource',
        },
        {
          test: /\.(png|jpe?g|gif|svg)$/i,
          type: 'asset/resource',
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: path.resolve(appDirectory, 'index.html'),
      }),
      new webpack.DefinePlugin({
        __DEV__: JSON.stringify(!isProd),
        'process.env.NODE_ENV': JSON.stringify(isProd ? 'production' : 'development'),
      }),
    ],
    devServer: {
      port: 3000,
      hot: true,
      historyApiFallback: true,
      open: true,
    },
  };
};
