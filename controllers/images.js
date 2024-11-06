const { cloudinary } = require('../cloudinary');
const { Image } = require('../models/project'); // Correctly import the Image model

// Process uploaded images and manage reference counts
async function processUploadedImages(req, res, next) {
    try {
        const imageFiles = [];

        for (const file of req.files) {
            // Retrieve pHash directly from Cloudinary using the public ID
            const uploadResult = await cloudinary.api.resource(file.filename, { phash: true });

            const hash = uploadResult.phash;
            const existingImage = await Image.findOne({ hash });

            if (existingImage) {
                existingImage.referenceCount += 1;
                await existingImage.save();

                // Delete the newly uploaded image from Cloudinary since it is a duplicate
                await cloudinary.uploader.destroy(file.filename);

                imageFiles.push({ url: existingImage.url, filename: existingImage.filename, hash: existingImage.hash });
            } else {
                const newImage = await Image.create({ url: uploadResult.secure_url, filename: file.filename, hash, referenceCount: 1 });
                imageFiles.push({ url: newImage.url, filename: newImage.filename, hash: newImage.hash });
            }
        }

        req.body.image = imageFiles;
        next();
    } catch (error) {
        next(error);
    }
}

async function processUploadedSingleImage(req, res, next) {
    try {
        if (!req.file) {
            return res.status(400).json({ status: "error", message: "No image file uploaded" });
        }

        // Retrieve pHash directly from Cloudinary using the public ID
        const uploadResult = await cloudinary.api.resource(req.file.filename, { phash: true });
        const hash = uploadResult.phash;
        const existingImage = await Image.findOne({ hash });

        let imageFile;

        if (existingImage) {
            existingImage.referenceCount += 1;
            await existingImage.save();

            // Delete the newly uploaded image from Cloudinary since it is a duplicate
            await cloudinary.uploader.destroy(req.file.filename);

            imageFile = { url: existingImage.url, filename: existingImage.filename, hash: existingImage.hash };
        } else {
            const newImage = await Image.create({
                url: uploadResult.secure_url,
                filename: req.file.filename,
                hash,
                referenceCount: 1,
            });
            imageFile = { url: newImage.url, filename: newImage.filename, hash: newImage.hash };
        }

        req.body.image = imageFile;
        next();
    } catch (error) {
        next(error);
    }
}


// Increment the reference count for an image
async function incrementImageReference(hash) {
    let image = await Image.findOne({ hash });
    if (image) {
        image.referenceCount += 1;
        await image.save();
    } else {
        throw new Error(`Image with hash ${hash} not found.`);
    }
}

// Decrement the reference count for an image and delete it from Cloudinary if necessary
async function decrementImageReference(hash) {
    let image = await Image.findOne({ hash });
    if (image) {
        image.referenceCount -= 1;
        console.log("Reference Count: ", image.referenceCount)
        if (image.referenceCount <= 0) {
            console.log("Deleting image")
            await cloudinary.uploader.destroy(image.filename);
            await Image.deleteOne({ hash }); // Use deleteOne to remove the document
        } else {
            await image.save();
        }
    } else {
        throw new Error(`Image with hash ${hash} not found.`);
    }
}


// Generate a signed URL with a token for accessing an image
function generateSignedUrl(publicId) {
    const timestamp = Math.round((new Date()).getTime() / 1000); // current timestamp in seconds
    const url = cloudinary.url(publicId, {
        sign_url: true,
        type: 'authenticated',
        timestamp: timestamp,
        transformation: [
            { width: 500, crop: "scale" }
        ],
        expires_at: timestamp + 3600 // URL expires in 1 hour
    });

    return url;
}

module.exports = {
    processUploadedImages,
    incrementImageReference,
    decrementImageReference,
    generateSignedUrl,
    processUploadedSingleImage
};
