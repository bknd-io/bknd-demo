import {
   em,
   entity,
   systemEntity,
   text,
   boolean,
   jsonSchema,
   media,
   medium,
   libsql,
} from "bknd";
import { serve, registerLocalMediaAdapter } from "bknd/adapter/node";
import { secureRandomString } from "bknd/utils";
import { readFile } from "node:fs/promises";
import { createClient } from "@libsql/client";

const local = registerLocalMediaAdapter();

const schema = em(
   {
      posts: entity("posts", {
         title: text(),
         content: text({
            html_config: {
               element: "textarea",
               props: { rows: 4 },
            },
         }),
         active: boolean(),
         tags: jsonSchema({
            schema: {
               type: "array",
               items: {
                  type: "string",
               },
               default: [],
            },
         }),
         images: media(),
      }),
      comments: entity("comments", {
         content: text().required(),
      }),
      users: systemEntity("users", {
         avatar: medium(),
      }),
      media: systemEntity("media", {}),
   },
   ({ relation }, { posts, comments, users, media }) => {
      relation(comments).manyToOne(posts);
      relation(posts).manyToOne(users).polyToMany(media, {
         mappedBy: "images",
      });
      relation(users).polyToOne(media, {
         mappedBy: "avatar",
      });
   }
);

serve({
   connection: libsql(createClient({ url: ":memory:" })),
   initialConfig: {
      server: {
         mcp: {
            enabled: true,
            path: "/mcp",
         },
      },
      auth: {
         enabled: true,
         jwt: {
            issuer: "stackblitz-example",
            secret: secureRandomString(64),
         },
      },
      data: schema.toJSON(),
      media: {
         enabled: true,
         adapter: local({
            path: "./uploads",
         }),
      },
   },
   options: {
      seed: async (ctx) => {
         await ctx.app.createUser({
            email: "sample@stackblitz.com",
            password: "12345678",
         });

         await ctx.em.mutator("posts").insertMany([
            {
               title: "Sample post",
               active: true,
               tags: ["one"],
               users_id: 1,
            },
         ]);

         // upload files
         const api = ctx.app.getApi();
         const file = await readFile(
            "./fixtures/ahmet-yuksek-FSw9F6FOORw-unsplash.jpg"
         );
         await api.media.uploadToEntity("posts", 1, "images", file);
      },
   },
});
