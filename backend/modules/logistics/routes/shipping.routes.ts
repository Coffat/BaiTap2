import { Router } from 'express';
import { ShippingController } from '../controllers/shipping.controller.js';

const router = Router();

// Endpoint public or protected depending on business rule (usually public for checkout calculation)
router.post('/calculate-fee', ShippingController.calculateFee);

// Proxy GHN Master Data
router.get('/provinces', ShippingController.getProvinces);
router.get('/districts', ShippingController.getDistricts);
router.get('/wards', ShippingController.getWards);

export default router;
