# Google Forms API Integration in a MEAN Stack Application

## Scope

This guide assumes you have completed Step 1:

-   Created a Google Cloud project.
-   Enabled the Google Forms API.
-   Configured OAuth consent and OAuth credentials.
-   Identified the Google account that will own and manage the forms.

The implementation below uses **Google Forms as the form/question and
response store** and keeps only application metadata in MongoDB.

> Important limitation: the Google Forms API can create and update forms
> and read responses, but it does not provide an API method to submit
> responses. If users must submit through your application, embed the
> Google-hosted responder form (or open it in a new tab). A completely
> custom Angular form UI needs a separate response-submission
> backend/storage solution.

------------------------------------------------------------------------

## 1. Architecture

``` text
Angular application
  |
  | HTTPS requests to your own backend
  v
Node.js + Express API
  |                         \
  | Google Forms API         \ MongoDB
  v                           v
Google Forms              Form metadata only
  |
  v
Google-hosted responses
```

Recommended responsibilities:

  Data                                       Where it lives
  ------------------------------------------ ------------------------------------
  Form title, description and questions      Google Forms
  Submitted answers                          Google Forms
  Google Form ID and application ownership   MongoDB
  Users, roles and permissions               MongoDB
  Reports/export (optional)                  Forms API and/or Google Sheets API

Do not put Google OAuth client secrets or refresh tokens in Angular.

------------------------------------------------------------------------

## 2. Create the Node.js project and install packages

If you already have an Express backend, run the install command from
that backend folder.

``` bash
npm install googleapis dotenv
```

Suggested structure:

``` text
backend/
  src/
    config/
      googleAuth.js
    controllers/
      forms.controller.js
    routes/
      forms.routes.js
    services/
      googleForms.service.js
    app.js
  .env
  package.json
```

------------------------------------------------------------------------

## 3. Configure environment variables

Create or update `backend/.env`:

``` env
PORT=3000

GOOGLE_CLIENT_ID=YOUR_OAUTH_CLIENT_ID
GOOGLE_CLIENT_SECRET=YOUR_OAUTH_CLIENT_SECRET
GOOGLE_REDIRECT_URI=YOUR_CONFIGURED_REDIRECT_URI
GOOGLE_REFRESH_TOKEN=YOUR_REFRESH_TOKEN

MONGODB_URI=YOUR_MONGODB_CONNECTION_STRING
```

Add `.env` to `.gitignore`:

``` gitignore
.env
```

Use a secure secret manager in production. Do not commit credentials to
Git or return them from an API endpoint.

### OAuth scopes

For creating/updating forms and reading responses, use the minimum
scopes your application needs:

``` text
https://www.googleapis.com/auth/forms.body
https://www.googleapis.com/auth/forms.responses.readonly
```

If you later need to manage other Google resources, add only the
additional scopes required.

### Important OAuth note

The refresh token must belong to an account that has permission to
create and access the forms. If your app will manage forms for many
different Google users, implement per-user OAuth authorization and
securely store each user's refresh token. Do not use one developer's
refresh token as if it grants access to every user's Google Forms.

------------------------------------------------------------------------

## 4. Configure Google authentication

Create `src/config/googleAuth.js`:

``` javascript
const { google } = require("googleapis");

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

oauth2Client.setCredentials({
  refresh_token: process.env.GOOGLE_REFRESH_TOKEN
});

module.exports = oauth2Client;
```

Create `src/services/googleForms.service.js`:

``` javascript
const { google } = require("googleapis");
const auth = require("../config/googleAuth");

const formsApi = google.forms({
  version: "v1",
  auth
});

module.exports = formsApi;
```

Google's client library can refresh access tokens using the refresh
token. Handle authentication errors centrally and never log tokens.

------------------------------------------------------------------------

## 5. Create a form controller

Create `src/controllers/forms.controller.js`.

This example supports short text, paragraph text, multiple choice,
checkboxes and dropdown questions.

``` javascript
const formsApi = require("../services/googleForms.service");

// Convert your application's question format into Google Forms API items.
function buildQuestionRequest(question, index) {
  let questionConfig;

  switch (question.type) {
    case "TEXT":
      questionConfig = {
        textQuestion: { paragraph: false }
      };
      break;

    case "PARAGRAPH":
      questionConfig = {
        textQuestion: { paragraph: true }
      };
      break;

    case "MULTIPLE_CHOICE":
      questionConfig = {
        choiceQuestion: {
          type: "RADIO",
          options: question.options.map(value => ({ value }))
        }
      };
      break;

    case "CHECKBOXES":
      questionConfig = {
        choiceQuestion: {
          type: "CHECKBOX",
          options: question.options.map(value => ({ value }))
        }
      };
      break;

    case "DROPDOWN":
      questionConfig = {
        choiceQuestion: {
          type: "DROP_DOWN",
          options: question.options.map(value => ({ value }))
        }
      };
      break;

    default:
      throw new Error(`Unsupported question type: ${question.type}`);
  }

  return {
    createItem: {
      item: {
        title: question.title,
        questionItem: {
          question: {
            required: Boolean(question.required),
            ...questionConfig
          }
        }
      },
      location: { index }
    }
  };
}

exports.createForm = async (req, res) => {
  try {
    const { title, description, questions = [] } = req.body;

    if (!title || typeof title !== "string") {
      return res.status(400).json({ message: "A form title is required." });
    }

    if (!Array.isArray(questions)) {
      return res.status(400).json({ message: "questions must be an array." });
    }

    // Create the form.
    const created = await formsApi.forms.create({
      requestBody: {
        info: {
          title,
          documentTitle: title,
          description
        }
      }
    });

    const formId = created.data.formId;

    // Add all questions in one batch request.
    if (questions.length > 0) {
      const requests = questions.map(buildQuestionRequest);

      await formsApi.forms.batchUpdate({
        formId,
        requestBody: { requests }
      });
    }

    // Fetch the completed form to return its responder URL.
    const formResult = await formsApi.forms.get({ formId });

    return res.status(201).json({
      success: true,
      formId,
      title: formResult.data.info?.title,
      responderUri: formResult.data.responderUri
    });
  } catch (error) {
    console.error("Create form error:", error.message);
    return res.status(500).json({
      message: "Unable to create Google Form."
    });
  }
};

exports.getForm = async (req, res) => {
  try {
    const { formId } = req.params;

    const result = await formsApi.forms.get({ formId });

    return res.json({
      success: true,
      form: result.data
    });
  } catch (error) {
    console.error("Get form error:", error.message);
    return res.status(500).json({
      message: "Unable to retrieve Google Form."
    });
  }
};

exports.getResponses = async (req, res) => {
  try {
    const { formId } = req.params;
    const pageSize = Math.min(Number(req.query.pageSize) || 100, 500);

    const result = await formsApi.forms.responses.list({
      formId,
      pageSize,
      pageToken: req.query.pageToken
    });

    return res.json({
      success: true,
      responses: result.data.responses || [],
      nextPageToken: result.data.nextPageToken || null
    });
  } catch (error) {
    console.error("Get responses error:", error.message);
    return res.status(500).json({
      message: "Unable to retrieve form responses."
    });
  }
};
```

### Question format expected by this endpoint

Example request body:

``` json
{
  "title": "Customer Registration",
  "description": "Please complete your details.",
  "questions": [
    {
      "title": "Full name",
      "type": "TEXT",
      "required": true
    },
    {
      "title": "About you",
      "type": "PARAGRAPH",
      "required": false
    },
    {
      "title": "Select your city",
      "type": "MULTIPLE_CHOICE",
      "options": ["Delhi", "Mumbai", "Pune"],
      "required": true
    },
    {
      "title": "Which services interest you?",
      "type": "CHECKBOXES",
      "options": ["Consulting", "Training", "Support"],
      "required": false
    },
    {
      "title": "Preferred contact method",
      "type": "DROPDOWN",
      "options": ["Email", "Phone"],
      "required": true
    }
  ]
}
```

Validate question types, option counts, title lengths and payload sizes
before calling Google. The sample is a starting point; add the question
types and validation rules your product requires.

------------------------------------------------------------------------

## 6. Add Express routes

Create `src/routes/forms.routes.js`:

``` javascript
const express = require("express");
const router = express.Router();

const formsController = require("../controllers/forms.controller");

// Add your authentication and authorization middleware to these routes.
router.post("/", formsController.createForm);
router.get("/:formId", formsController.getForm);
router.get("/:formId/responses", formsController.getResponses);

module.exports = router;
```

Mount the routes in your Express app:

``` javascript
require("dotenv").config();

const express = require("express");
const app = express();

app.use(express.json({ limit: "1mb" }));
app.use("/api/forms", require("./routes/forms.routes"));

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`API running on port ${port}`);
});
```

If your project uses a different entry point or TypeScript, adapt the
imports and file paths accordingly.

------------------------------------------------------------------------

## 7. Store only form metadata in MongoDB

You do not need to save every question or response in MongoDB. Store a
reference to the Google Form and the application-specific access
information.

Example Mongoose model `src/models/form.model.js`:

``` javascript
const mongoose = require("mongoose");

const formSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    googleFormId: {
      type: String,
      required: true,
      unique: true
    },
    responderUri: {
      type: String
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    status: {
      type: String,
      enum: ["active", "archived"],
      default: "active"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Form", formSchema);
```

After Google creates the form, save `formId`, `responderUri`, title and
the authenticated application's user ID in MongoDB.

**Security:** Every get-form and get-responses endpoint must verify that
the logged-in user is allowed to access that form. Do not trust a
`formId` supplied by the browser without checking ownership or
permissions.

------------------------------------------------------------------------

## 8. Connect Angular to the backend

Create an Angular service, for example
`src/app/services/forms.service.ts`:

``` typescript
import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";

@Injectable({
  providedIn: "root"
})
export class FormsService {
  private readonly apiUrl = "/api/forms";

  constructor(private http: HttpClient) {}

  createForm(payload: any): Observable<any> {
    return this.http.post(this.apiUrl, payload);
  }

  getForm(formId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/${formId}`);
  }

  getResponses(formId: string, pageToken?: string): Observable<any> {
    let url = `${this.apiUrl}/${formId}/responses?pageSize=100`;

    if (pageToken) {
      url += `&pageToken=${encodeURIComponent(pageToken)}`;
    }

    return this.http.get(url);
  }
}
```

Example component:

``` typescript
import { Component } from "@angular/core";
import { FormsService } from "./services/forms.service";

@Component({
  selector: "app-form-create",
  templateUrl: "./form-create.component.html"
})
export class FormCreateComponent {
  responderUri = "";
  loading = false;
  errorMessage = "";

  constructor(private formsService: FormsService) {}

  createCustomerForm(): void {
    this.loading = true;
    this.errorMessage = "";

    const payload = {
      title: "Customer Registration",
      questions: [
        {
          title: "Full name",
          type: "TEXT",
          required: true
        },
        {
          title: "City",
          type: "MULTIPLE_CHOICE",
          options: ["Delhi", "Mumbai", "Pune"],
          required: true
        }
      ]
    };

    this.formsService.createForm(payload).subscribe({
      next: (result) => {
        this.responderUri = result.responderUri;
        this.loading = false;
      },
      error: () => {
        this.errorMessage = "Unable to create the form.";
        this.loading = false;
      }
    });
  }
}
```

Template:

``` html
<button (click)="createCustomerForm()" [disabled]="loading">
  {{ loading ? "Creating..." : "Create Google Form" }}
</button>

<p *ngIf="errorMessage">{{ errorMessage }}</p>

<a *ngIf="responderUri" [href]="responderUri" target="_blank"
   rel="noopener noreferrer">
  Open Google Form
</a>
```

------------------------------------------------------------------------

## 9. Display the Google Form inside Angular

The simplest supported submission experience is to embed the
Google-hosted form.

Because Angular sanitizes iframe URLs, use `DomSanitizer` and only trust
a URL returned by your own backend after validating that it is a Google
Forms responder URL.

Component:

``` typescript
import { DomSanitizer, SafeResourceUrl } from "@angular/platform-browser";

safeFormUrl: SafeResourceUrl | null = null;

constructor(private sanitizer: DomSanitizer) {}

showGoogleForm(url: string): void {
  const parsed = new URL(url);

  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== "docs.google.com" ||
    !parsed.pathname.startsWith("/forms/")
  ) {
    throw new Error("Unexpected Google Forms URL");
  }

  this.safeFormUrl =
    this.sanitizer.bypassSecurityTrustResourceUrl(url);
}
```

Template:

``` html
<iframe
  *ngIf="safeFormUrl"
  [src]="safeFormUrl"
  width="100%"
  height="750"
  title="Google Form"
  frameborder="0">
</iframe>
```

The URL validation above is a basic example. Match it to the exact
responder URL format returned by the Forms API in your environment. Do
not apply `bypassSecurityTrustResourceUrl` to arbitrary user-provided
URLs.

Users submit the embedded Google Form directly. Their answers are stored
by Google Forms, not your MongoDB database.

------------------------------------------------------------------------

## 10. Test the implementation

Use Postman or your API client.

### Create a form

``` http
POST http://localhost:3000/api/forms
Content-Type: application/json
```

Send the sample JSON from Section 5.

Expected response shape:

``` json
{
  "success": true,
  "formId": "GOOGLE_FORM_ID",
  "title": "Customer Registration",
  "responderUri": "https://docs.google.com/forms/..."
}
```

Open `responderUri` and submit a test response.

### Read the form

``` http
GET http://localhost:3000/api/forms/GOOGLE_FORM_ID
```

### Read responses

``` http
GET http://localhost:3000/api/forms/GOOGLE_FORM_ID/responses
```

If there are more responses than fit in one page, use the returned
`nextPageToken` in the next request.

------------------------------------------------------------------------

## 11. Production checklist

-   [ ] OAuth refresh tokens and client secrets are stored securely on
    the backend.
-   [ ] The Google account used by OAuth owns the form or has the
    required access.
-   [ ] Your app authenticates users before allowing form creation or
    response access.
-   [ ] Form ownership is checked on every request.
-   [ ] Request bodies and question definitions are validated.
-   [ ] Google API errors and quota errors are handled.
-   [ ] Response listing uses pagination.
-   [ ] Sensitive response data is not unnecessarily copied into logs or
    MongoDB.
-   [ ] The application has a plan for Google account revocation, token
    expiry and form deletion.
-   [ ] Your privacy notice explains that form responses are stored and
    processed by Google.

------------------------------------------------------------------------

## 12. Key limitation and design decision

Choose the integration based on the user experience you need:

  -----------------------------------------------------------------------
  Requirement                         Recommended design
  ----------------------------------- -----------------------------------
  Use Google's form UI and avoid      Google Forms API + embedded
  storing responses in MongoDB        responder form

  Build your own Angular form UI and  Not supported by the Forms API
  store responses in Google Forms     submission methods

  Build your own Angular UI and avoid Use another response destination,
  MongoDB response storage            such as Google Sheets API, or a
                                      dedicated backend store

  Need a durable application database Keep application metadata in
  for reporting and access control    MongoDB; optionally sync selected
                                      response data
  -----------------------------------------------------------------------

For a straightforward MEAN application, start with the embedded Google
Form approach. It gives you Google-managed response storage while your
application retains control over authentication, form listing and access
permissions.

## Official documentation

-   Google Forms API overview:
    https://developers.google.com/workspace/forms/api
-   Create and update forms:
    https://developers.google.com/workspace/forms/api/guides/create-form
-   Retrieve form responses:
    https://developers.google.com/workspace/forms/api/guides/retrieve-forms-responses
-   Google API Node.js client:
    https://github.com/googleapis/google-api-nodejs-client
-   OAuth 2.0 for web server applications:
    https://developers.google.com/identity/protocols/oauth2/web-server
