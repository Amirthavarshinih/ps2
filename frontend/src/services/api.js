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

export const fetchModuleData = async (endpoint) => {
  try {
    const response = await axios.get(`${API_BASE}/${endpoint}`);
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
