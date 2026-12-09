import { Router, json, RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { Customer, CustomerData, isCustomerData, isNewCustomer } from '../app/data/customer-data';
 
export function createCustomerApi(dataFile: string, requireSession: RequestHandler): Router {
  const router = Router();
  let writes = Promise.resolve();
 
  async function readCustomers(): Promise<CustomerData> {
    const data: unknown = JSON.parse(await readFile(dataFile, 'utf8'));
    if (!isCustomerData(data)) {
      throw new Error('Invalid customer JSON data.');
    }
    return data;
  }
 
  async function persistCustomers(data: CustomerData): Promise<void> {
    const temporaryFile = `${dataFile}.tmp`;
    await writeFile(temporaryFile, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    await rename(temporaryFile, dataFile);
  }
 
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.use(requireSession);
 
  router.get('/', async (_req, res, next) => {
    try {
      res.json(await readCustomers());
    } catch (error) {
      next(error);
    }
  });
 
  router.use(json({ limit: '16kb' }));
 
  const saveCustomer: RequestHandler = (req, res) => {
    const input: unknown = req.body;
    if (!isNewCustomer(input)) {
      res.status(400).json({ message: 'Enter valid customer details, email, latitude and longitude.' });
      return;
    }
 
    // Serialize all customer mutations against the same JSON file.
    writes = writes.then(async () => {
      try {
        const data = await readCustomers();
        const id = req.method === 'PUT' ? req.params['id'] : undefined;
        const existing = id === undefined ? undefined : data.customers.find((customer) => customer.id === id);
        if (id !== undefined && !existing) {
          res.status(404).json({ message: 'Customer not found.' });
          return;
        }
        const customer: Customer = {
          id: existing?.id ?? `C-${randomUUID()}`,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          email: input.email.trim(),
          address: input.address.trim(),
          city: input.city.trim(),
          state: input.state.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          orders: existing?.orders ?? []
        };
        const updated: CustomerData = {
          customers: existing
            ? data.customers.map((entry) => entry.id === existing.id ? customer : entry)
            : [...data.customers, customer]
        };
        await persistCustomers(updated);
        res.status(existing ? 200 : 201).json(customer);
      } catch (error) {
        console.error('Unable to persist customer data:', error);
        res.status(500).json({ message: 'Unable to save the customer. Please try again.' });
      }
    });
  };
 
  router.post('/', saveCustomer);
  router.put('/:id', saveCustomer);
  router.delete('/:id', (req, res) => {
    writes = writes.then(async () => {
      try {
        const data = await readCustomers();
        const customers = data.customers.filter((customer) => customer.id !== req.params['id']);
        if (customers.length === data.customers.length) {
          res.status(404).json({ message: 'Customer not found.' });
          return;
        }
        await persistCustomers({ customers });
        res.sendStatus(204);
      } catch (error) {
        console.error('Unable to delete customer data:', error);
        res.status(500).json({ message: 'Unable to delete the customer. Please try again.' });
      }
    });
  });
 
  return router;
}
 