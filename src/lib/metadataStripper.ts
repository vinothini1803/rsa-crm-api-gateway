import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import AdmZip from 'adm-zip';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';

interface MetadataStripResult {
  success: boolean;
  message: string;
  method: string;
}

class MetadataStripper {
  /**
   * Strip metadata from images using Sharp (BEST for images)
   * Handles: JPG, PNG, WebP, TIFF, GIF, AVIF
   */
  async stripImageMetadata(inputPath: string, outputPath: string): Promise<MetadataStripResult> {
    try {
      const fileStats = fsSync.statSync(inputPath);
      const originalSize = fileStats.size;

      await sharp(inputPath)
        .rotate() // Auto-rotate based on EXIF orientation, then strip
        .withMetadata({
          // Explicitly remove all metadata
          exif: {},           // Remove EXIF (camera, GPS, settings)
          icc: undefined,     // Remove color profile metadata
        })
        .toFile(outputPath);

      const newStats = fsSync.statSync(outputPath);
      const removedBytes = originalSize - newStats.size;

      return {
        success: true,
        message: `Image metadata stripped (${removedBytes} bytes removed)`,
        method: 'sharp'
      };
    } catch (error: any) {
      throw new Error(`Sharp failed: ${error.message}`);
    }
  }

  /**
   * Strip metadata from PDFs using pdf-lib
   * Removes: Author, Creator, Producer, Title, Subject, Keywords, Dates
   */
  async stripPdfMetadata(inputPath: string, outputPath: string): Promise<MetadataStripResult> {
    try {
      const existingPdfBytes = await fs.readFile(inputPath);
      const pdfDoc = await PDFDocument.load(Uint8Array.from(existingPdfBytes), {
        ignoreEncryption: true // Try to load even if encrypted
      });

      // Clear all standard metadata fields
      pdfDoc.setTitle('');
      pdfDoc.setAuthor('');
      pdfDoc.setSubject('');
      pdfDoc.setKeywords([]);
      pdfDoc.setProducer('');
      pdfDoc.setCreator('');
      pdfDoc.setCreationDate(new Date(0)); // Epoch time
      pdfDoc.setModificationDate(new Date(0));

      const pdfBytes = await pdfDoc.save({
        useObjectStreams: false // Better compatibility
      });
      await fs.writeFile(outputPath, pdfBytes);

      return {
        success: true,
        message: 'PDF metadata stripped (author, dates, properties removed)',
        method: 'pdf-lib'
      };
    } catch (error: any) {
      throw new Error(`PDF-lib failed: ${error.message}`);
    }
  }

  /**
   * Strip metadata from Office documents using adm-zip (BEST for Office)
   * Handles: DOCX, XLSX, PPTX (ZIP-based formats)
   */
  async stripOfficeMetadata(inputPath: string, outputPath: string): Promise<MetadataStripResult> {
    try {
      const zip = new AdmZip(inputPath);
      const zipEntries = zip.getEntries();
      const newZip = new AdmZip();

      // Metadata files to completely remove
      const metadataFilesToRemove = [
        'docProps/core.xml',      // Author, title, created/modified dates
        'docProps/app.xml',       // Company, manager, application info
        'docProps/custom.xml',    // Custom properties
      ];

      // XML files that may contain metadata attributes
      const xmlFilesToClean = [
        'word/document.xml',      // DOCX: Contains rsid (revision IDs)
        'xl/workbook.xml',        // XLSX: Contains date attributes
        'xl/sharedStrings.xml',   // XLSX: May contain metadata
        'ppt/presentation.xml',   // PPTX: Contains creation info
      ];

      let removedCount = 0;
      let cleanedCount = 0;

      for (const entry of zipEntries) {
        const entryName = entry.entryName;

        // Skip metadata files entirely
        if (metadataFilesToRemove.some(metaFile => entryName === metaFile)) {
          removedCount++;
          continue;
        }

        // Clean XML files that might contain metadata
        if (xmlFilesToClean.some(file => entryName.includes(file.split('/').pop() || ''))) {
          let content = entry.getData().toString('utf8');
          const originalLength = content.length;

          // Remove metadata attributes (common patterns)
          content = content.replace(/\s+w:rsid\w*="[^"]*"/g, '');           // Word revision IDs
          content = content.replace(/\s+w:author="[^"]*"/g, '');            // Author
          content = content.replace(/\s+w:date="[^"]*"/g, '');              // Dates
          content = content.replace(/\s+creator="[^"]*"/g, '');             // Creator
          content = content.replace(/\s+lastModifiedBy="[^"]*"/g, '');      // Last modifier
          content = content.replace(/\s+created="[^"]*"/g, '');             // Created date
          content = content.replace(/\s+modified="[^"]*"/g, '');            // Modified date
          content = content.replace(/\s+cp:lastModifiedBy="[^"]*"/g, '');   // Last modified by

          if (content.length < originalLength) {
            cleanedCount++;
          }

          newZip.addFile(entryName, Buffer.from(content, 'utf8'));
        } else {
          // Keep other files unchanged
          newZip.addFile(entryName, entry.getData());
        }
      }

      // Add minimal core.xml (required by Office formats)
      const minimalCoreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" 
                   xmlns:dc="http://purl.org/dc/elements/1.1/" 
                   xmlns:dcterms="http://purl.org/dc/terms/" 
                   xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dcterms:created xsi:type="dcterms:W3CDTF">2000-01-01T00:00:00Z</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">2000-01-01T00:00:00Z</dcterms:modified>
</cp:coreProperties>`;

      newZip.addFile('docProps/core.xml', Buffer.from(minimalCoreXml, 'utf8'));

      // Write cleaned document
      newZip.writeZip(outputPath);

      return {
        success: true,
        message: `Office metadata stripped (${removedCount} files removed, ${cleanedCount} files cleaned)`,
        method: 'adm-zip'
      };
    } catch (error: any) {
      throw new Error(`adm-zip failed: ${error.message}`);
    }
  }

  /**
   * Main method: Routes to appropriate handler based on file type
   */
  async stripMetadata(filePath: string): Promise<MetadataStripResult> {
    const ext = path.extname(filePath).toLowerCase();
    const tempPath = filePath + '.temp';

    try {
      let result: MetadataStripResult;

      // Images: Use Sharp (fastest, best quality)
      if (['.jpg', '.jpeg', '.png', '.webp', '.tiff', '.tif', '.gif', '.bmp', '.avif'].includes(ext)) {
        result = await this.stripImageMetadata(filePath, tempPath);
      }
      // PDFs: Use pdf-lib
      else if (ext === '.pdf') {
        result = await this.stripPdfMetadata(filePath, tempPath);
      }
      // Modern Office: Use adm-zip (DOCX, XLSX, PPTX)
      else if (['.docx', '.xlsx', '.pptx'].includes(ext)) {
        result = await this.stripOfficeMetadata(filePath, tempPath);
      }
      // Old formats: Limited support
      else if (['.doc', '.xls', '.ppt'].includes(ext)) {
        console.warn(`⚠️  Old format ${ext} has limited metadata stripping. Recommend converting to modern format.`);
        return {
          success: false,
          message: `Old format ${ext} not fully supported. Convert to ${ext}x format.`,
          method: 'none'
        };
      }
      // Unsupported
      else {
        return {
          success: false,
          message: `File type ${ext} not supported for metadata stripping`,
          method: 'none'
        };
      }

      // Replace original with cleaned version
      await fs.unlink(filePath);
      await fs.rename(tempPath, filePath);

      console.log(`✓ ${result.message} - ${path.basename(filePath)}`);
      return result;

    } catch (error: any) {
      // Cleanup temp file on error
      try {
        if (fsSync.existsSync(tempPath)) {
          await fs.unlink(tempPath);
        }
      } catch (e) {
        // Ignore cleanup errors
      }

      throw new Error(`Metadata stripping failed for ${path.basename(filePath)}: ${error.message}`);
    }
  }

  /**
   * Batch process multiple files
   */
  async stripMetadataBatch(filePaths: string[]): Promise<Map<string, MetadataStripResult>> {
    const results = new Map<string, MetadataStripResult>();

    for (const filePath of filePaths) {
      try {
        const result = await this.stripMetadata(filePath);
        results.set(filePath, result);
      } catch (error: any) {
        results.set(filePath, {
          success: false,
          message: error.message,
          method: 'failed'
        });
      }
    }

    return results;
  }

  /**
   * Get supported file types
   */
  getSupportedExtensions(): string[] {
    return [
      // Images
      '.jpg', '.jpeg', '.png', '.webp', '.tiff', '.tif', '.gif', '.bmp', '.avif',
      // PDFs
      '.pdf',
      // Modern Office
      '.docx', '.xlsx', '.pptx'
    ];
  }

  /**
   * Check if file type is supported
   */
  isSupported(filePath: string): boolean {
    const ext = path.extname(filePath).toLowerCase();
    return this.getSupportedExtensions().includes(ext);
  }

  /**
   * Cleanup (no resources needed for this approach)
   */
  async close(): Promise<void> {
    // No cleanup needed - all libraries are synchronous or self-managed
  }
}

export default MetadataStripper;