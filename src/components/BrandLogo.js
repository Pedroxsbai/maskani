import React from 'react';
import { Image, StyleSheet } from 'react-native';

const logo = require('../../assets/maskani-logo.png');

export default function BrandLogo({ width = 122 }) {
  return <Image source={logo} resizeMode="contain" style={[styles.logo, { width, height: width * 0.208 }]} accessibilityLabel="MASKANI" />;
}

const styles = StyleSheet.create({
  logo: { backgroundColor: '#FFFFFF' },
});
