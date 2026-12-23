const Report = require('../models/Report');
const Verification = require('../models/Verification');
const Location = require('../models/Location');

const getReports = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, location_id } = req.query;

    const result = await Report.findAll({
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
      status,
      location_id: location_id ? parseInt(location_id) : undefined,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch reports',
    });
  }
};

const getReportById = async (req, res) => {
  try {
    const { id } = req.params;
    const report = await Report.findById(id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found',
      });
    }

    // Get verification counts
    const verificationCounts = await Verification.getCounts(id);

    res.json({
      success: true,
      data: {
        report,
        verification_counts: verificationCounts,
      },
    });
  } catch (error) {
    console.error('Get report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch report',
    });
  }
};

const createReport = async (req, res) => {
  try {
    const { location_id, report_type, description, client_request_id } = req.body;
    const user_id = req.user.id;

    if (client_request_id) {
      const existing = await Report.findByClientRequestId(user_id, client_request_id);
      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Report created successfully',
          data: { report: existing },
        });
      }
    }

    // Verify location exists
    const location = await Location.findById(location_id);
    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Location not found',
      });
    }

    const report = await Report.create({
      location_id: parseInt(location_id),
      user_id,
      report_type,
      description,
      client_request_id: client_request_id || null,
    });

    res.status(201).json({
      success: true,
      message: 'Report created successfully',
      data: { report },
    });
  } catch (error) {
    console.error('Create report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create report',
    });
  }
};

const verifyReport = async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.id;

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found',
      });
    }

    // Check if user already voted
    const existingVote = await Verification.findByReportAndUser(id, user_id);
    if (existingVote) {
      return res.status(409).json({
        success: false,
        message: 'You have already voted on this report',
      });
    }

    // Create verification vote
    await Verification.create({ report_id: id, user_id, vote: 'verify' });

    // Get updated counts
    const counts = await Verification.getCounts(id);

    // Update report status based on votes
    let newStatus = 'pending';
    if (counts.verify_count >= 3 && counts.verify_count > counts.dispute_count * 2) {
      newStatus = 'verified';
    } else if (counts.dispute_count >= 3 && counts.dispute_count > counts.verify_count * 2) {
      newStatus = 'disputed';
    }

    if (newStatus !== report.status) {
      await Report.updateStatus(id, newStatus);
    }

    // If verified, update location verification status
    if (newStatus === 'verified') {
      await Location.updateStats(report.location_id, {
        verified: true,
        verification_count: counts.verify_count,
      });
    }

    res.json({
      success: true,
      message: 'Report verified successfully',
      data: {
        verification_counts: counts,
        report_status: newStatus,
      },
    });
  } catch (error) {
    console.error('Verify report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify report',
    });
  }
};

const disputeReport = async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.id;

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found',
      });
    }

    // Check if user already voted
    const existingVote = await Verification.findByReportAndUser(id, user_id);
    if (existingVote) {
      return res.status(409).json({
        success: false,
        message: 'You have already voted on this report',
      });
    }

    // Create verification vote
    await Verification.create({ report_id: id, user_id, vote: 'dispute' });

    // Get updated counts
    const counts = await Verification.getCounts(id);

    // Update report status based on votes
    let newStatus = 'pending';
    if (counts.verify_count >= 3 && counts.verify_count > counts.dispute_count * 2) {
      newStatus = 'verified';
    } else if (counts.dispute_count >= 3 && counts.dispute_count > counts.verify_count * 2) {
      newStatus = 'disputed';
    }

    if (newStatus !== report.status) {
      await Report.updateStatus(id, newStatus);
    }

    res.json({
      success: true,
      message: 'Report disputed successfully',
      data: {
        verification_counts: counts,
        report_status: newStatus,
      },
    });
  } catch (error) {
    console.error('Dispute report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to dispute report',
    });
  }
};

module.exports = {
  getReports,
  getReportById,
  createReport,
  verifyReport,
  disputeReport,
};