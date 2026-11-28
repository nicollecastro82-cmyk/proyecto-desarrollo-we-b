import { ApiClient } from "./servicios/http.js";
import { AuthService } from "./servicios/auth-service.js";
import { RestaurantService } from "./servicios/restaurant-service.js";
import { ModuleModel } from "./modelos/module-model.js";
import { CartModel } from "./modelos/cart-model.js";
import { ShellView } from "./vistas/shell-view.js";
import { ModuleView } from "./vistas/module-view.js";
import { OrderBuilderView } from "./vistas/order-builder-view.js";
import { AuthController } from "./controladores/auth-controller.js";
import { DashboardController } from "./controladores/dashboard-controller.js";
import { ModuleController } from "./controladores/module-controller.js";
import { OrderBuilderController } from "./controladores/order-builder-controller.js";
import { AppController } from "./controladores/app-controller.js";

const client = new ApiClient();
const shell = new ShellView();
const authService = new AuthService(client);
const restaurantService = new RestaurantService(client);
const model = new ModuleModel(restaurantService);
const moduleView = new ModuleView(shell);
const orderBuilderView = new OrderBuilderView(shell);
const auth = new AuthController(authService, shell);
const getUser = () => auth.user;
const dashboard = new DashboardController(restaurantService, shell, getUser);
const modules = new ModuleController(client, restaurantService, model, moduleView, shell, getUser);
const orderBuilder = new OrderBuilderController(client, new CartModel(), orderBuilderView, shell, getUser);
const app = new AppController({ auth, dashboard, modules, orderBuilder, shell });

app.init();
