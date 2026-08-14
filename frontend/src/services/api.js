import axios from 'axios';

const API_BASE = '/api';

export const fetchHealth = async () => {
  try {
    const response = await axios.get(`${API_BASE}/health`);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message: error.response?.data?.message || 'Backend API unavailable',
      database: 'disconnected'
    };
  }
};

export const fetchModuleData = async (endpoint, params = {}) => {
  try {
    const response = await axios.get(`${API_BASE}/${endpoint}`, { params });
    return response.data;
  } catch (error) {
    console.error(`Error fetching /api/${endpoint}:`, error);
    return {
      success: false,
      message: error.response?.data?.message || `Failed to fetch data for /api/${endpoint}`,
      data: null
    };
  }
};

export const fetchForecastSummary = async () => {
  return fetchModuleData('forecasts/summary');
};

export const fetchForecastById = async (id) => {
  return fetchModuleData(`forecasts/${id}`);
};

export const triggerForecastIngestion = async () => {
  try {
    const response = await axios.post(`${API_BASE}/forecasts/ingest`);
    return response.data;
  } catch (error) {
    return {
      success: false,
      message: error.response?.data?.message || 'Ingestion request failed'
    };
  }
};
