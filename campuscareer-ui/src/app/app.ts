import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Root component: just a placeholder where the router puts the current page. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class App {}
