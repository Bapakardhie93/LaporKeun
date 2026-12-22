module.exports = ({ config }) => {
  const plugins = (config.plugins ?? []).filter(
    (plugin) => plugin !== 'react-native-maps',
  );
  plugins.push([
    'react-native-maps',
    {
      ...(process.env.GOOGLE_MAPS_ANDROID_API_KEY
        ? {
            androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
          }
        : {}),
      ...(process.env.GOOGLE_MAPS_IOS_API_KEY
        ? { iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_IOS_API_KEY }
        : {}),
    },
  ]);
  return { ...config, plugins };
};
