const express = require('express');
const adminController = require('../controllers/adminController');
const { restrictToAdmin } = require('../middlewares/auth');

const router = express.Router();

// Apply restrictToAdmin to all /admin routes in this router
router.use('/admin', restrictToAdmin);

// Sedes admin
router.post('/admin/sedes', adminController.createSede);
router.put('/admin/sedes/:id_sede', adminController.updateSede);
router.delete('/admin/sedes/:id_sede', adminController.deleteSede);

// States admin
router.get('/admin/states', adminController.getStates);
router.post('/admin/states', adminController.createState);
router.put('/admin/states/:id_estado', adminController.updateState);
router.delete('/admin/states/:id_estado', adminController.deleteState);
router.post('/admin/states/:id_estado/tasks', adminController.createStateTask);
router.delete('/admin/state-tasks/:id_task', adminController.deleteStateTask);

// Workflows admin
router.get('/admin/workflows', adminController.getWorkflows);
router.post('/admin/workflows', adminController.createWorkflow);
router.put('/admin/workflows/:id', adminController.updateWorkflow);
router.delete('/admin/workflows/:id', adminController.deleteWorkflow);
router.put('/admin/workflows/:id/states', adminController.setWorkflowStates);
router.post('/admin/workflows/:id/states', adminController.addStateToWorkflow);
router.delete('/admin/workflows/:id/states/:id_estado', adminController.removeStateFromWorkflow);


// Users admin
router.get('/admin/users', adminController.getUsers);
router.post('/admin/users', adminController.createUser);
router.put('/admin/users/:id_usuario', adminController.updateUser);
router.delete('/admin/users/:id_usuario', adminController.deleteUser);

// Portfolios admin
router.post('/admin/portfolios', adminController.createPortfolio);
router.put('/admin/portfolios/:id', adminController.updatePortfolio);
router.delete('/admin/portfolios/:id', adminController.deletePortfolio);

// CAPEX Types admin
router.get('/admin/capex-types', adminController.getTiposCapex);
router.post('/admin/capex-types', adminController.createTipoCapex);
router.put('/admin/capex-types/:id', adminController.updateTipoCapex);
router.delete('/admin/capex-types/:id', adminController.deleteTipoCapex);
router.post('/admin/capex-types/:id/subtypes', adminController.createSubtipoCapex);
router.put('/admin/capex-subtypes/:id', adminController.updateSubtipoCapex);
router.delete('/admin/capex-subtypes/:id', adminController.deleteSubtipoCapex);

// Portfolio Budgets admin
router.post('/admin/portfolios/:id/budgets', adminController.createPortfolioBudget);
router.put('/admin/portfolio-budgets/:budgetId', adminController.updatePortfolioBudget);
router.delete('/admin/portfolio-budgets/:budgetId', adminController.deletePortfolioBudget);

// Invoice Types admin
router.get('/admin/invoice-types', adminController.getTiposFactura);
router.post('/admin/invoice-types', adminController.createTipoFactura);
router.put('/admin/invoice-types/:id', adminController.updateTipoFactura);
router.delete('/admin/invoice-types/:id', adminController.deleteTipoFactura);

// Maintenance Mode admin
router.get('/admin/maintenance', adminController.getMaintenanceStatus);
router.put('/admin/maintenance', adminController.updateMaintenanceStatus);

// Active Sessions admin (Monitoreo de usuarios conectados)
router.get('/admin/active-sessions', adminController.getActiveSessions);
router.delete('/admin/active-sessions/:id_sesion', adminController.closeSession);

// Backups admin
const backupsController = require('../controllers/admin/backups.controller');
router.post('/admin/backups/export', backupsController.generateBackup);
router.get('/admin/backups', backupsController.getBackupsList);
router.get('/admin/backups/download/:filename', backupsController.downloadBackup);
router.post('/admin/backups/restore', backupsController.restoreExistingBackup);
router.post('/admin/backups/upload', backupsController.restoreUploadedBackup);

module.exports = router;
