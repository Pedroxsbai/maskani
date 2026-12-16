import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { AppDataProvider } from './src/context/AppDataContext';
import { appRepository } from './src/data/repositories/AsyncStorageAppRepository';
import AppNavigator from './src/navigation/AppNavigator';

export default function App() {
  return (
    <AppDataProvider repository={appRepository}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <AppNavigator />
    </AppDataProvider>
  );
}
