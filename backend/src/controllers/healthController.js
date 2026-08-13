const supabase = require('../config/supabaseClient');

exports.getHealthStatus = async (req, res) => {
  let dbStatus = 'disconnected';
  
  if (supabase) {
    try {
      // Simple lightweight query to check DB connectivity
      const { error } = await supabase.from('sku_master').select('count', { count: 'exact', head: true });
      if (!error) {
        dbStatus = 'connected';
      } else {
        dbStatus = `configured (table check: ${error.message})`;
      }
    } catch (err) {
      dbStatus = `error (${err.message})`;
    }
  }

  res.status(200).json({
    status: 'success',
    message: 'TrendWear P2 S&OP Backend API is operational',
    database: dbStatus,
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
};
