import { loadEnv } from './env';
it('boots from the example environment without a camera key and rejects malformed configured keys safely',()=>{
  expect(loadEnv({DATABASE_URL:'postgresql://localhost/cyberguard',CAMERA_SECRET_KEY:''}).CAMERA_SECRET_KEY).toBeUndefined();
  expect(loadEnv({DATABASE_URL:'postgresql://localhost/cyberguard'}).CAMERA_SECRET_KEY).toBeUndefined();
  const key=Buffer.alloc(32,1).toString('base64');
  expect(loadEnv({DATABASE_URL:'postgresql://localhost/cyberguard',CAMERA_SECRET_KEY:key}).CAMERA_SECRET_KEY).toBe(key);
  expect(()=>loadEnv({DATABASE_URL:'postgresql://localhost/cyberguard',CAMERA_SECRET_KEY:'bad-private-key'})).toThrow('Invalid environment configuration: CAMERA_SECRET_KEY');
});
