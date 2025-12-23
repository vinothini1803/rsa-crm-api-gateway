//Requirement;
import config from '../config/config.json';

//Localhost Base URL;
const baseUrl = config.userService.host;
const port = process.env.PORT;
const version = config.userService.version
export const API_Gateway_Url = `${baseUrl}:${port}/${version}`;

//Live Server Host url need to mention here;
const LiveBaseUrl = process.env.BASE_URL;
const LiveVersion = config.userService.version
export const Live_API_Gateway_Url = `${LiveBaseUrl}/${LiveVersion}`;

console.log(API_Gateway_Url);




//Service Routes;

//User Routes;
const userService = `${baseUrl}/${config.userService.port}/${config.userService.version}/${config.userService.serviceAccess.user}`;

//export
export const services = {
  userService,
};
