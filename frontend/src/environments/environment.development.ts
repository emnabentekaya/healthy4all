/**
 * Development settings (npm start, or ng build --configuration development): the API runs apart,
 * on port 5000 (python -m fastapi dev app/main.py --port 5000). Replaces environment.ts through
 * "fileReplacements" in angular.json.
 */
export const environment = {
  production: false,
  apiUrl: 'http://localhost:5000/api',
};
